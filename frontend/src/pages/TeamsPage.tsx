import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { teamsApi, type Team } from "../api/teams";
import Modal from "../components/Modal";
import TeamForm from "../components/TeamForm";

function TeamCard({
  team,
  onEdit,
  onDelete,
}: {
  team: Team;
  onEdit: (t: Team) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <Users size={14} className="text-indigo-400" />
          <span className="font-medium text-white">{team.name}</span>
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => onEdit(team)}
            className="p-1 text-gray-500 hover:text-white transition-colors"
          >
            <Pencil size={13} />
          </button>
          <button
            onClick={() => onDelete(team.id)}
            className="p-1 text-gray-500 hover:text-red-400 transition-colors"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
      {team.description && (
        <p className="text-sm text-gray-400">{team.description}</p>
      )}
      {team.parent_team_id && (
        <p className="text-xs text-gray-600 mt-1">Sub-team</p>
      )}
    </div>
  );
}

export default function TeamsPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<"create" | Team | null>(null);

  const { data: teams = [], isLoading } = useQuery({
    queryKey: ["teams"],
    queryFn: teamsApi.list,
  });

  const createMutation = useMutation({
    mutationFn: teamsApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teams"] });
      setModal(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Team> }) =>
      teamsApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teams"] });
      setModal(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: teamsApi.delete,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["teams"] }),
  });

  const handleDelete = (id: string) => {
    if (confirm("Delete this team?")) deleteMutation.mutate(id);
  };

  const isEditing = modal !== null && modal !== "create";

  if (isLoading) return <p className="text-gray-400">Loading teams...</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold">Teams</h2>
        <button
          onClick={() => setModal("create")}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-3 py-1.5 rounded-md transition-colors"
        >
          <Plus size={14} />
          New team
        </button>
      </div>

      {!teams.length ? (
        <p className="text-gray-500">No teams yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {teams.map((t) => (
            <TeamCard
              key={t.id}
              team={t}
              onEdit={setModal}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {modal !== null && (
        <Modal
          title={isEditing ? "Edit team" : "New team"}
          onClose={() => setModal(null)}
        >
          <TeamForm
            initial={isEditing ? (modal as Team) : {}}
            teams={teams}
            isLoading={createMutation.isPending || updateMutation.isPending}
            onSubmit={(data) => {
              if (isEditing) {
                updateMutation.mutate({ id: (modal as Team).id, data });
              } else {
                createMutation.mutate(data);
              }
            }}
          />
        </Modal>
      )}
    </div>
  );
}
