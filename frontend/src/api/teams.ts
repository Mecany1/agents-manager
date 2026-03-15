import { api } from "./client";

export interface Team {
  id: string;
  name: string;
  description: string | null;
  parent_team_id: string | null;
  created_at: string;
  updated_at: string;
  sub_teams?: Team[];
}

export const teamsApi = {
  list: () => api.get<Team[]>("/api/v1/teams/").then((r) => r.data),
  get: (id: string) => api.get<Team>(`/api/v1/teams/${id}`).then((r) => r.data),
  create: (data: Partial<Team>) => api.post<Team>("/api/v1/teams/", data).then((r) => r.data),
  update: (id: string, data: Partial<Team>) => api.patch<Team>(`/api/v1/teams/${id}`, data).then((r) => r.data),
  delete: (id: string) => api.delete(`/api/v1/teams/${id}`),
};
