import { api } from "./client";

export type AgentStatus = "idle" | "running" | "waiting" | "error";

export interface Agent {
  id: string;
  name: string;
  agent_prompt: string | null;
  title: string | null;
  status: AgentStatus;
  config: Record<string, unknown>;
  team_id: string | null;
  parent_agent_id: string | null;
  created_at: string;
  updated_at: string;
  subordinates?: Agent[];
}

export const agentsApi = {
  list: (params?: { team_id?: string; status?: string }) =>
    api.get<Agent[]>("/api/v1/agents/", { params }).then((r) => r.data),
  get: (id: string) => api.get<Agent>(`/api/v1/agents/${id}`).then((r) => r.data),
  create: (data: Partial<Agent>) => api.post<Agent>("/api/v1/agents/", data).then((r) => r.data),
  update: (id: string, data: Partial<Agent>) =>
    api.patch<Agent>(`/api/v1/agents/${id}`, data).then((r) => r.data),
  delete: (id: string) => api.delete(`/api/v1/agents/${id}`),
};
