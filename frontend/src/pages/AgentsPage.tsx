import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { clsx } from "clsx";
import { agentsApi, type Agent, type AgentStatus } from "../api/agents";
import Modal from "../components/Modal";
import AgentForm from "../components/AgentForm";

const statusColors: Record<AgentStatus, string> = {
  active: "bg-green-500",
  idle: "bg-yellow-500",
  busy: "bg-blue-500",
  offline: "bg-gray-500",
};

function AgentCard({
  agent,
  onEdit,
  onDelete,
}: {
  agent: Agent;
  onEdit: (a: Agent) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <Bot size={14} className="text-indigo-400" />
          <span className="font-medium text-white">{agent.name}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="flex items-center gap-1 text-xs text-gray-400 mr-1">
            <span className={clsx("w-2 h-2 rounded-full", statusColors[agent.status])} />
            {agent.status}
          </span>
          <button
            onClick={() => onEdit(agent)}
            className="p-1 text-gray-500 hover:text-white transition-colors"
          >
            <Pencil size={13} />
          </button>
          <button
            onClick={() => onDelete(agent.id)}
            className="p-1 text-gray-500 hover:text-red-400 transition-colors"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
      {agent.description && (
        <p className="text-sm text-gray-400">{agent.description}</p>
      )}
      {agent.title && <p className="text-xs text-gray-500 mt-1">{agent.title}</p>}
    </div>
  );
}

export default function AgentsPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<"create" | Agent | null>(null);

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ["agents"],
    queryFn: () => agentsApi.list(),
  });

  const createMutation = useMutation({
    mutationFn: (data: Partial<Agent>) => agentsApi.create({ ...data, status: "active" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agents"] });
      setModal(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Agent> }) =>
      agentsApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agents"] });
      setModal(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: agentsApi.delete,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agents"] }),
  });

  const handleDelete = (id: string) => {
    if (confirm("Delete this agent?")) deleteMutation.mutate(id);
  };

  const isEditing = modal !== null && modal !== "create";

  if (isLoading) return <p className="text-gray-400">Loading agents...</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold">Agents</h2>
        <button
          onClick={() => setModal("create")}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-3 py-1.5 rounded-md transition-colors"
        >
          <Plus size={14} />
          New agent
        </button>
      </div>

      {!agents.length ? (
        <p className="text-gray-500">No agents yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.map((a) => (
            <AgentCard
              key={a.id}
              agent={a}
              onEdit={setModal}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {modal !== null && (
        <Modal
          title={isEditing ? "Edit agent" : "New agent"}
          onClose={() => setModal(null)}
        >
          <div className="max-h-[70vh] overflow-y-auto pr-1">
            <AgentForm
              initial={isEditing ? (modal as Agent) : {}}
              agents={agents}
              isLoading={createMutation.isPending || updateMutation.isPending}
              onSubmit={(data) => {
                if (isEditing) {
                  updateMutation.mutate({ id: (modal as Agent).id, data });
                } else {
                  createMutation.mutate(data);
                }
              }}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}
