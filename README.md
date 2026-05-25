# Agent Showdown — Vanilla ReAct vs LangGraph

Side-by-side live comparison of two agents answering the same question.

- **Left — Vanilla ReAct**: a single LLM in a `while` loop with tools. One tool call per step, sequential, no retry.
- **Right — LangGraph**: `planner → parallel searcher (fan-out) → critic → synthesizer`. The critic can route back to the planner with refined queries if findings are weak.

Both stream reasoning to the browser over SSE. The LangGraph panel renders a live React Flow graph that lights up nodes as they execute.

## Tradeoff

- Simple factoids: vanilla wins on latency and tokens.
- Multi-hop: LangGraph wins via parallel search.
- Ambiguous / weak-source: LangGraph wins via critic-driven retry.

Three preset queries demonstrate each case.

## Stack

- Next.js 16 (App Router, Turbopack), React 19
- `@langchain/langgraph` 1.x (`StateGraph` + `Send` for fan-out)
- `@langchain/anthropic` (Claude Haiku 4.5 by default)
- `@tavily/core` for web search
- React Flow for the graph viz
- Tailwind v4 for styling

## Running locally

```bash
cp .env.local.example .env.local
# Fill in ANTHROPIC_API_KEY and TAVILY_API_KEY
npm install
npm run dev
```

Visit http://localhost:3000.

### Env vars

| name | required | notes |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | yes | https://console.anthropic.com |
| `TAVILY_API_KEY` | yes | https://tavily.com (1000 free searches/month) |
| `ANTHROPIC_MODEL` | no | defaults to `claude-haiku-4-5` |

## Deploy (Vercel)

1. Push to GitHub.
2. Import at https://vercel.com/new.
3. Add the env vars in the Vercel dashboard.
4. Deploy.

The SSE routes use the Node runtime (`runtime = "nodejs"`, `maxDuration = 60`) — works on Vercel Hobby.
