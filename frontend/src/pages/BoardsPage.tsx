import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { clsx } from "clsx";
import { Bot, LayoutGrid, Network, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { agentsApi, type Agent, type AgentStatus } from "../api/agents";
import { teamsApi, type Team } from "../api/teams";
import AgentForm from "../components/AgentForm";
import AgentOrgChart from "../components/AgentOrgChart";
import Modal from "../components/Modal";
import RunModal from "../components/RunModal";
import TeamForm from "../components/TeamForm";

// ── Agent card (compact, lives inside a board) ───────────────────────────────

const statusColors: Record<AgentStatus, string> = {
  idle:    "bg-green-500",
  running: "bg-blue-500",
  waiting: "bg-yellow-500",
  error:   "bg-red-500",
};

function AgentChip({
  agent,
  onEdit,
  onDelete,
}: {
  agent: Agent;
  onEdit: (a: Agent) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="group flex items-center justify-between bg-gray-800 hover:bg-gray-750 border border-gray-700 rounded-lg px-3 py-2.5 min-w-[160px]">
      <div className="flex items-center gap-2 min-w-0">
        <span className={clsx("w-2 h-2 rounded-full shrink-0", statusColors[agent.status])} />
        <div className="min-w-0">
          <p className="text-sm font-medium text-white truncate">{agent.name}</p>
          {agent.title && <p className="text-xs text-gray-500 truncate">{agent.title}</p>}
        </div>
      </div>
      <div className="flex gap-0.5 ml-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => onEdit(agent)} className="p-1 text-gray-500 hover:text-white">
          <Pencil size={11} />
        </button>
        <button onClick={() => onDelete(agent.id)} className="p-1 text-gray-500 hover:text-red-400">
          <Trash2 size={11} />
        </button>
      </div>
    </div>
  );
}

// ── Board (one team + its agents) ────────────────────────────────────────────

function Board({
  team,
  agents,
  onEditTeam,
  onDeleteTeam,
  onAddAgent,
  onEditAgent,
  onDeleteAgent,
  onRun,
}: {
  team: Team;
  agents: Agent[];
  onEditTeam: (t: Team) => void;
  onDeleteTeam: (id: string) => void;
  onAddAgent: (teamId: string) => void;
  onEditAgent: (a: Agent) => void;
  onDeleteAgent: (id: string) => void;
  onRun: (team: Team) => void;
}) {
  const [view, setView] = useState<"grid" | "chart">("chart");
  const isEmpty = agents.length === 0;

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      {/* Board header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-semibold text-white">{team.name}</h3>
          {team.description && (
            <p className="text-xs text-gray-500 mt-0.5">{team.description}</p>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0 ml-3">
          {!isEmpty && (
            <div className="flex items-center bg-gray-800 border border-gray-700 rounded-md p-0.5 mr-1">
              <button
                onClick={() => setView("grid")}
                className={clsx("p-1 rounded transition-colors", view === "grid" ? "bg-gray-600 text-white" : "text-gray-500 hover:text-gray-300")}
                title="Grid view"
              >
                <LayoutGrid size={12} />
              </button>
              <button
                onClick={() => setView("chart")}
                className={clsx("p-1 rounded transition-colors", view === "chart" ? "bg-gray-600 text-white" : "text-gray-500 hover:text-gray-300")}
                title="Org chart"
              >
                <Network size={12} />
              </button>
            </div>
          )}
          <button
            onClick={() => onRun(team)}
            disabled={agents.length === 0}
            className="flex items-center gap-1 text-xs text-green-400 hover:text-green-300 disabled:text-gray-600 disabled:border-gray-700 border border-green-500/30 hover:border-green-400/50 rounded-md px-2 py-1 transition-colors"
            title={agents.length === 0 ? "Add agents first" : "Run this board"}
          >
            <Play size={11} /> Run
          </button>
          <button
            onClick={() => onAddAgent(team.id)}
            className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 border border-indigo-500/30 hover:border-indigo-400/50 rounded-md px-2 py-1 transition-colors"
          >
            <Plus size={11} /> Agent
          </button>
          <button onClick={() => onEditTeam(team)} className="p-1.5 text-gray-500 hover:text-white transition-colors">
            <Pencil size={12} />
          </button>
          <button onClick={() => onDeleteTeam(team.id)} className="p-1.5 text-gray-500 hover:text-red-400 transition-colors">
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      {/* Board body */}
      {isEmpty ? (
        <div className="border-2 border-dashed border-gray-700 rounded-lg flex flex-col items-center justify-center py-8 gap-2 text-gray-600">
          <Bot size={20} />
          <p className="text-sm">No agents yet</p>
        </div>
      ) : view === "grid" ? (
        <div className="flex flex-wrap gap-2">
          {agents.map((a) => (
            <AgentChip
              key={a.id}
              agent={a}
              onEdit={onEditAgent}
              onDelete={onDeleteAgent}
            />
          ))}
        </div>
      ) : (
        <AgentOrgChart agents={agents} onEdit={onEditAgent} onDelete={onDeleteAgent} />
      )}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

type TeamModal = "create" | Team | null;
type AgentModal = { teamId: string } | Agent | null;

export default function BoardsPage() {
  const qc = useQueryClient();
  const [teamModal, setTeamModal] = useState<TeamModal>(null);
  const [agentModal, setAgentModal] = useState<AgentModal>(null);
  const [runTeam, setRunTeam] = useState<Team | null>(null);

  const { data: teams = [], isLoading: teamsLoading } = useQuery({
    queryKey: ["teams"],
    queryFn: teamsApi.list,
  });

  const { data: agents = [], isLoading: agentsLoading } = useQuery({
    queryKey: ["agents"],
    queryFn: () => agentsApi.list(),
  });

  // ── Team mutations ──
  const createTeam = useMutation({
    mutationFn: teamsApi.create,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["teams"] }); setTeamModal(null); },
  });
  const updateTeam = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Team> }) => teamsApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["teams"] }); setTeamModal(null); },
  });
  const deleteTeam = useMutation({
    mutationFn: teamsApi.delete,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teams"] }),
  });

  // ── Agent mutations ──
  const createAgent = useMutation({
    mutationFn: (data: Partial<Agent>) => agentsApi.create({ ...data, status: "idle" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["agents"] }); setAgentModal(null); },
  });
  const updateAgent = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Agent> }) => agentsApi.update(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["agents"] }); setAgentModal(null); },
  });
  const deleteAgent = useMutation({
    mutationFn: agentsApi.delete,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agents"] }),
  });

  // ── Helpers ──
  const agentsByTeam = (teamId: string) => agents.filter((a) => a.team_id === teamId);
  const isEditingTeam = teamModal !== null && teamModal !== "create";
  const isEditingAgent = agentModal !== null && "id" in agentModal;

  if (teamsLoading || agentsLoading) return <p className="text-gray-400">Loading…</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold">Boards</h2>
        <button
          onClick={() => setTeamModal("create")}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-3 py-1.5 rounded-md transition-colors"
        >
          <Plus size={14} /> New board
        </button>
      </div>

      {!teams.length ? (
        <p className="text-gray-500">No boards yet. Create one to get started.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {teams.map((team) => (
            <Board
              key={team.id}
              team={team}
              agents={agentsByTeam(team.id)}
              onEditTeam={setTeamModal}
              onDeleteTeam={(id) => { if (confirm("Delete this board?")) deleteTeam.mutate(id); }}
              onAddAgent={(teamId) => setAgentModal({ teamId })}
              onEditAgent={setAgentModal}
              onDeleteAgent={(id) => { if (confirm("Delete this agent?")) deleteAgent.mutate(id); }}
              onRun={setRunTeam}
            />
          ))}
        </div>
      )}

      {/* Team modal */}
      {teamModal !== null && (
        <Modal
          title={isEditingTeam ? "Edit board" : "New board"}
          onClose={() => setTeamModal(null)}
        >
          <TeamForm
            initial={isEditingTeam ? (teamModal as Team) : {}}
            isLoading={createTeam.isPending || updateTeam.isPending}
            onSubmit={(data) => {
              if (isEditingTeam) {
                updateTeam.mutate({ id: (teamModal as Team).id, data });
              } else {
                createTeam.mutate(data);
              }
            }}
          />
        </Modal>
      )}

      {/* Run modal */}
      {runTeam !== null && (
        <RunModal
          teamId={runTeam.id}
          teamName={runTeam.name}
          onClose={() => setRunTeam(null)}
        />
      )}

      {/* Agent modal */}
      {agentModal !== null && (
        <Modal
          title={isEditingAgent ? "Edit agent" : "New agent"}
          onClose={() => setAgentModal(null)}
          size="lg"
        >
          <div className="max-h-[70vh] overflow-y-auto pr-1">
            <AgentForm
              initial={isEditingAgent ? (agentModal as Agent) : {}}
              agents={agents}
              lockedTeamId={isEditingAgent ? undefined : (agentModal as { teamId: string }).teamId}
              isLoading={createAgent.isPending || updateAgent.isPending}
              onSubmit={(data) => {
                if (isEditingAgent) {
                  updateAgent.mutate({ id: (agentModal as Agent).id, data });
                } else {
                  createAgent.mutate(data);
                }
              }}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}
