import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { type Agent } from "../api/agents";
import { teamsApi } from "../api/teams";

interface Props {
  initial?: Partial<Agent>;
  agents: Agent[];
  lockedTeamId?: string;
  onSubmit: (data: Partial<Agent>) => void;
  isLoading: boolean;
}

export default function AgentForm({ initial = {}, agents, lockedTeamId, onSubmit, isLoading }: Props) {
  const [name, setName] = useState(initial.name ?? "");
  const [title, setTitle] = useState(initial.title ?? "");
  const [agentPrompt, setAgentPrompt] = useState(initial.agent_prompt ?? "");
  const [teamId, setTeamId] = useState(initial.team_id ?? lockedTeamId ?? "");
  const [parentAgentId, setParentAgentId] = useState(initial.parent_agent_id ?? "");

  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: teamsApi.list });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name,
      title: title || null,
      agent_prompt: agentPrompt || null,
      team_id: teamId || null,
      parent_agent_id: parentAgentId || null,
    });
  };

  const inputClass =
    "w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label className="block text-sm text-gray-400 mb-1">Name *</label>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
      </div>
      <div>
        <label className="block text-sm text-gray-400 mb-1">Title</label>
        <input
          placeholder="e.g. Research Lead, Code Reviewer"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </div>
      <div>
        <label className="block text-sm text-gray-400 mb-1">Agent Prompt</label>
        <textarea
          rows={6}
          placeholder="Describe this agent's role, responsibilities and behaviour..."
          value={agentPrompt}
          onChange={(e) => setAgentPrompt(e.target.value)}
          className={`${inputClass} resize-y`}
        />
      </div>
      {lockedTeamId ? (
        <div>
          <label className="block text-sm text-gray-400 mb-1">Board</label>
          <p className="text-sm text-white px-3 py-2 bg-gray-800 border border-gray-700 rounded-md">
            {teams.find((t) => t.id === lockedTeamId)?.name ?? "—"}
          </p>
        </div>
      ) : (
        <div>
          <label className="block text-sm text-gray-400 mb-1">Board</label>
          <select value={teamId} onChange={(e) => setTeamId(e.target.value)} className={inputClass}>
            <option value="">None</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className="block text-sm text-gray-400 mb-1">Reports to</label>
        <select
          value={parentAgentId}
          onChange={(e) => setParentAgentId(e.target.value)}
          className={inputClass}
        >
          <option value="">None</option>
          {agents
            .filter((a) => a.id !== initial.id)
            .map((a) => (
              <option key={a.id} value={a.id}>{a.name}{a.title ? ` — ${a.title}` : ""}</option>
            ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={isLoading}
        className="mt-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-md transition-colors"
      >
        {isLoading ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
