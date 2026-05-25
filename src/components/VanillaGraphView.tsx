"use client";

import { useMemo } from "react";
import ReactFlow, {
  Background,
  Handle,
  Position,
  type Edge,
  type Node,
  type NodeProps,
} from "reactflow";
import "reactflow/dist/style.css";

type Status = "idle" | "active" | "done";

type NodeData = { label: string; status: Status; sub?: string };

function StateNode({ data }: NodeProps<NodeData>) {
  const ring =
    data.status === "active"
      ? "ring-2 ring-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.7)] bg-amber-950/60"
      : data.status === "done"
        ? "ring-1 ring-emerald-500/70 bg-emerald-950/40"
        : "ring-1 ring-zinc-700 bg-zinc-900";
  return (
    <div
      className={`px-3 py-2 rounded-md ${ring} text-zinc-100 text-[11px] font-medium min-w-[110px] text-center transition-all`}
    >
      <Handle type="target" position={Position.Top} className="!bg-zinc-600" />
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        className="!bg-zinc-600"
      />
      <div className="uppercase tracking-wide">{data.label}</div>
      {data.sub && (
        <div className="text-[10px] text-zinc-400 mt-0.5 truncate max-w-[160px]">
          {data.sub}
        </div>
      )}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-zinc-600"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className="!bg-zinc-600"
      />
    </div>
  );
}

const nodeTypes = { stateNode: StateNode };

export function VanillaGraphView({
  active,
  visited,
  iterations,
  toolInvocations,
  done,
}: {
  active: Set<string>;
  visited: Set<string>;
  iterations: number;
  toolInvocations: number;
  done: boolean;
}) {
  const nodes: Node<NodeData>[] = useMemo(() => {
    const status = (id: string): Status =>
      active.has(id) ? "active" : visited.has(id) ? "done" : "idle";

    return [
      {
        id: "llm",
        type: "stateNode",
        position: { x: 40, y: 110 },
        data: {
          label: "LLM",
          status: status("llm"),
          sub: iterations > 0 ? `iter ${iterations} / 8` : "while-loop",
        },
      },
      {
        id: "tool",
        type: "stateNode",
        position: { x: 260, y: 110 },
        data: {
          label: "tool",
          status: status("tool"),
          sub:
            toolInvocations > 0
              ? `${toolInvocations} call${toolInvocations === 1 ? "" : "s"}`
              : "sequential",
        },
      },
    ];
  }, [active, visited, iterations, toolInvocations]);

  const edges: Edge[] = useMemo(
    () => [
      {
        id: "call",
        source: "llm",
        sourceHandle: "right",
        target: "tool",
        targetHandle: "left",
        label: "call",
        animated: active.has("tool"),
        style: { stroke: "#71717a" },
        labelStyle: { fill: "#a1a1aa", fontSize: 10 },
      },
      {
        id: "result",
        source: "tool",
        target: "llm",
        type: "smoothstep",
        label: "result (loop)",
        animated: active.has("tool"),
        style: { stroke: "#a1a1aa", strokeDasharray: "4 4" },
        labelStyle: { fill: "#a1a1aa", fontSize: 10 },
        pathOptions: { offset: 60 },
      },
      {
        id: "exit",
        source: "llm",
        target: "exit",
        animated: done,
        label: "answer",
        style: { stroke: done ? "#10b981" : "#3f3f46" },
        labelStyle: {
          fill: done ? "#10b981" : "#52525b",
          fontSize: 10,
        },
      },
    ],
    [active, done],
  );

  const allNodes: Node<NodeData>[] = useMemo(
    () => [
      ...nodes,
      {
        id: "exit",
        type: "stateNode",
        position: { x: 40, y: 230 },
        data: {
          label: "answer",
          status: done ? "done" : "idle",
        },
      },
    ],
    [nodes, done],
  );

  return (
    <div className="h-72 border border-zinc-800 rounded bg-zinc-950">
      <ReactFlow
        nodes={allNodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
        nodesDraggable={false}
        nodesConnectable={false}
        zoomOnScroll={false}
        panOnDrag={false}
      >
        <Background color="#27272a" gap={16} />
      </ReactFlow>
    </div>
  );
}
