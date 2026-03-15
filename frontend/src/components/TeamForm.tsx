import { useState } from "react";
import { type Team } from "../api/teams";

interface Props {
  initial?: Partial<Team>;
  teams: Team[];
  onSubmit: (data: Partial<Team>) => void;
  isLoading: boolean;
}

export default function TeamForm({ initial = {}, teams, onSubmit, isLoading }: Props) {
  const [name, setName] = useState(initial.name ?? "");
  const [description, setDescription] = useState(initial.description ?? "");
  const [parentTeamId, setParentTeamId] = useState(initial.parent_team_id ?? "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name,
      description: description || null,
      parent_team_id: parentTeamId || null,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label className="block text-sm text-gray-400 mb-1">Name *</label>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
      </div>
      <div>
        <label className="block text-sm text-gray-400 mb-1">Description</label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
        />
      </div>
      <div>
        <label className="block text-sm text-gray-400 mb-1">Parent team</label>
        <select
          value={parentTeamId}
          onChange={(e) => setParentTeamId(e.target.value)}
          className="w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
          <option value="">None</option>
          {teams
            .filter((t) => t.id !== initial.id)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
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
