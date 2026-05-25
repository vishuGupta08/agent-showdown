"use client";

import { useMemo } from "react";
import ReactFlow, {
  Background,
  Controls,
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
      ? "ring-2 ring-sky-400 shadow-[0_0_18px_rgba(56,189,248,0.7)] bg-sky-950/60"
      : data.status === "done"
        ? "ring-1 ring-emerald-500/70 bg-emerald-950/40"
        : "ring-1 ring-zinc-700 bg-zinc-900";
  return (
    <div
      className={`px-3 py-2 rounded-md ${ring} text-zinc-100 text-[11px] font-medium min-w-[110px] text-center transition-all`}
    >
      <Handle type="target" position={Position.Top} className="!bg-zinc-600" />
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
    </div>
  );
}

const nodeTypes = { stateNode: StateNode };

export function GraphView({
  active,
  visited,
  searcherCount,
  searcherActive,
}: {
  active: Set<string>;
  visited: Set<string>;
  searcherCount: number;
  searcherActive: number;
}) {
  const nodes: Node<NodeData>[] = useMemo(() => {
    const status = (id: string): Status =>
      active.has(id) ? "active" : visited.has(id) ? "done" : "idle";

    const searcherSub =
      searcherCount > 0
        ? `${searcherActive}/${searcherCount} running`
        : "fan-out";

    return [
      {
        id: "planner",
        type: "stateNode",
        position: { x: 140, y: 0 },
        data: { label: "planner", status: status("planner") },
      },
      {
        id: "searcher",
        type: "stateNode",
        position: { x: 140, y: 90 },
        data: {
          label: "searcher",
          status: status("searcher"),
          sub: searcherSub,
        },
      },
      {
        id: "critic",
        type: "stateNode",
        position: { x: 140, y: 180 },
        data: { label: "critic", status: status("critic") },
      },
      {
        id: "synthesizer",
        type: "stateNode",
        position: { x: 140, y: 270 },
        data: { label: "synthesizer", status: status("synthesizer") },
      },
    ];
  }, [active, visited, searcherCount, searcherActive]);

  const edges: Edge[] = useMemo(
    () => [
      {
        id: "e1",
        source: "planner",
        target: "searcher",
        label: "parallel",
        animated: active.has("searcher"),
        style: { stroke: "#71717a" },
        labelStyle: { fill: "#a1a1aa", fontSize: 10 },
      },
      {
        id: "e2",
        source: "searcher",
        target: "critic",
        animated: active.has("critic"),
        style: { stroke: "#71717a" },
      },
      {
        id: "e3",
        source: "critic",
        target: "synthesizer",
        label: "good",
        animated: active.has("synthesizer"),
        style: { stroke: "#10b981" },
        labelStyle: { fill: "#10b981", fontSize: 10 },
      },
      {
        id: "e4",
        source: "critic",
        target: "planner",
        label: "retry",
        type: "step",
        style: { stroke: "#f59e0b", strokeDasharray: "4 4" },
        labelStyle: { fill: "#f59e0b", fontSize: 10 },
      },
    ],
    [active],
  );

  return (
    <div className="h-72 border border-zinc-800 rounded bg-zinc-950">
      <ReactFlow
        nodes={nodes}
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
        <Controls showInteractive={false} className="!bg-zinc-900" />
      </ReactFlow>
    </div>
  );
}
