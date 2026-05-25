export type Preset = {
  key: "simple" | "multi" | "ambiguous";
  label: string;
  hint: string;
  query: string;
};

export const PRESETS: Preset[] = [
  {
    key: "simple",
    label: "Simple",
    hint: "One-shot factoid. Vanilla should win on latency.",
    query: "What is the capital of Australia?",
  },
  {
    key: "multi",
    label: "Multi-hop",
    hint: "Needs several searches. LangGraph fans out in parallel.",
    query:
      "Compare the latest flagship phones from Apple, Google, and Samsung in 2025: which has the best camera per dollar?",
  },
  {
    key: "ambiguous",
    label: "Ambiguous",
    hint: "First attempt likely fails. LangGraph's critic should trigger a retry.",
    query:
      "Why did the Anthropic team release Claude Opus 4.7, and what changed from the prior model?",
  },
];
