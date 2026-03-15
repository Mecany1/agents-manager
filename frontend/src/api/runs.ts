import { api } from "./client";

export type RunStatus = "pending" | "running" | "completed" | "failed";

export interface RunEvent {
  id: string;
  run_id: string;
  event_type: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface Run {
  id: string;
  team_id: string;
  task: string;
  status: RunStatus;
  result: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
  events: RunEvent[];
}

export const runsApi = {
  create: async (teamId: string, task: string): Promise<Run> => {
    const res = await api.post("/api/v1/runs/", { team_id: teamId, task });
    return res.data;
  },

  get: async (runId: string): Promise<Run> => {
    const res = await api.get(`/api/v1/runs/${runId}`);
    return res.data;
  },

  streamUrl: (runId: string): string => {
    const base = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
    return `${base}/api/v1/runs/${runId}/stream`;
  },
};
