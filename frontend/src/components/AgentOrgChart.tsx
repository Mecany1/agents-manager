import ReactFlow, {
  Background,
  type Edge,
  Handle,
  type Node,
  type NodeProps,
  Position,
} from "reactflow";
import "reactflow/dist/style.css";
import { clsx } from "clsx";
import { Pencil, Trash2 } from "lucide-react";
import { type Agent, type AgentStatus } from "../api/agents";

const NODE_W = 220;
const NODE_H = 68;
const GAP_X = 28;
const GAP_Y = 64;

const statusColors: Record<AgentStatus, string> = {
  idle:    "bg-green-500",
  running: "bg-blue-500",
  waiting: "bg-yellow-500",
  error:   "bg-red-500",
};

// ── Custom node ───────────────────────────────────────────────────────────────

function AgentNode({ data }: NodeProps) {
  const agent = data.agent as Agent;
  const onEdit = data.onEdit as (a: Agent) => void;
  const onDelete = data.onDelete as (id: string) => void;

  return (
    <>
      <Handle
        type="target"
        position={Position.Top}
        style={{ background: "#4b5563", border: "none", width: 8, height: 8 }}
      />
      <div
        className="bg-gray-800 border border-gray-700 rounded-lg px-3"
        style={{ width: NODE_W, height: NODE_H, display: "flex", flexDirection: "column", justifyContent: "center", pointerEvents: "all", cursor: "default" }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={clsx("w-2 h-2 rounded-full shrink-0", statusColors[agent.status])} />
            <span className="text-sm font-medium text-white leading-tight">{agent.name}</span>
          </div>
          <div className="flex gap-0.5 shrink-0">
            <button
              onClick={(e) => { e.stopPropagation(); onEdit(agent); }}
              className="p-1 text-gray-500 hover:text-white transition-colors"
              style={{ cursor: "pointer" }}
            >
              <Pencil size={11} />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(agent.id); }}
              className="p-1 text-gray-500 hover:text-red-400 transition-colors"
              style={{ cursor: "pointer" }}
            >
              <Trash2 size={11} />
            </button>
          </div>
        </div>
        <p className="text-xs text-gray-500 mt-0.5 pl-4 truncate">
          {agent.title ?? ""}
        </p>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        style={{ background: "#4b5563", border: "none", width: 8, height: 8 }}
      />
    </>
  );
}

const nodeTypes = { agentNode: AgentNode };

// ── Tree layout ───────────────────────────────────────────────────────────────

function buildLayout(
  agents: Agent[],
  onEdit: (a: Agent) => void,
  onDelete: (id: string) => void,
): { nodes: Node[]; edges: Edge[]; height: number } {
  const agentMap = new Map(agents.map((a) => [a.id, a]));

  const childrenMap = new Map<string | null, Agent[]>();
  agents.forEach((a) => {
    const pid = a.parent_agent_id && agentMap.has(a.parent_agent_id) ? a.parent_agent_id : null;
    if (!childrenMap.has(pid)) childrenMap.set(pid, []);
    childrenMap.get(pid)!.push(a);
  });

  function subtreeWidth(id: string): number {
    const kids = childrenMap.get(id) ?? [];
    if (!kids.length) return NODE_W;
    const total = kids.reduce((s, k) => s + subtreeWidth(k.id), 0) + GAP_X * (kids.length - 1);
    return Math.max(NODE_W, total);
  }

  const positions = new Map<string, { x: number; y: number }>();
  let maxDepth = 0;

  function place(id: string, centerX: number, depth: number) {
    const y = depth * (NODE_H + GAP_Y);
    positions.set(id, { x: centerX - NODE_W / 2, y });
    if (depth > maxDepth) maxDepth = depth;
    const kids = childrenMap.get(id) ?? [];
    if (!kids.length) return;
    const totalW = kids.reduce((s, k) => s + subtreeWidth(k.id), 0) + GAP_X * (kids.length - 1);
    let x = centerX - totalW / 2;
    kids.forEach((k) => {
      const kw = subtreeWidth(k.id);
      place(k.id, x + kw / 2, depth + 1);
      x += kw + GAP_X;
    });
  }

  const roots = childrenMap.get(null) ?? [];
  const totalRootsW =
    roots.reduce((s, r) => s + subtreeWidth(r.id), 0) + GAP_X * (roots.length - 1);
  let x = 0;
  roots.forEach((r) => {
    const rw = subtreeWidth(r.id);
    place(r.id, x + rw / 2, 0);
    x += rw + GAP_X;
  });

  const allX = [...positions.values()].map((p) => p.x);
  const minX = Math.min(...allX);
  const maxX = Math.max(...allX) + NODE_W;
  const offsetX = -minX + (totalRootsW - (maxX - minX)) / 2;

  const nodes: Node[] = agents.map((a) => {
    const pos = positions.get(a.id) ?? { x: 0, y: 0 };
    return {
      id: a.id,
      type: "agentNode",
      position: { x: pos.x + offsetX, y: pos.y },
      data: { agent: a, onEdit, onDelete },
      style: { width: NODE_W, height: NODE_H },
    };
  });

  const edges: Edge[] = agents
    .filter((a) => a.parent_agent_id && agentMap.has(a.parent_agent_id))
    .map((a) => ({
      id: `${a.parent_agent_id}-${a.id}`,
      source: a.parent_agent_id!,
      target: a.id,
      type: "smoothstep",
      style: { stroke: "#4b5563", strokeWidth: 1.5 },
    }));

  const height = (maxDepth + 1) * (NODE_H + GAP_Y) - GAP_Y;
  return { nodes, edges, height };
}

// ── Component ─────────────────────────────────────────────────────────────────

interface Props {
  agents: Agent[];
  onEdit: (a: Agent) => void;
  onDelete: (id: string) => void;
}

export default function AgentOrgChart({ agents, onEdit, onDelete }: Props) {
  const { nodes, edges, height } = buildLayout(agents, onEdit, onDelete);
  const containerHeight = Math.max(height + 48, 180);

  return (
    <div
      className="rounded-lg overflow-hidden border border-gray-700 bg-gray-950"
      style={{ height: containerHeight }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.25 }}
        nodesDraggable={false}
        nodesConnectable={false}
        selectNodesOnDrag={false}
        zoomOnScroll={false}
        zoomOnPinch={false}
        zoomOnDoubleClick={false}
        panOnDrag={false}
        preventScrolling={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#1f2937" gap={20} size={1} />
      </ReactFlow>
    </div>
  );
}
