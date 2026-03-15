import { clsx } from "clsx";
import { AlertCircle, CheckCircle2, Loader2, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { runsApi, type Run } from "../api/runs";
import Modal from "./Modal";

interface LogEntry {
  event_type: string;
  payload: Record<string, unknown>;
}

const EVENT_LABELS: Record<string, string> = {
  agent_start: "▶",
  delegation: "↳",
  agent_result: "✓",
  done: "✅",
  error: "✗",
};

function EventLine({ entry }: { entry: LogEntry }) {
  const icon = EVENT_LABELS[entry.event_type] ?? "·";
  const { event_type, payload } = entry;

  let label = "";
  if (event_type === "agent_start") {
    label = `[${payload.agent_name}] started — ${payload.task}`;
  } else if (event_type === "delegation") {
    label = `[${payload.from_agent}] → [${payload.to_agent}]: ${payload.task}`;
  } else if (event_type === "agent_result") {
    label = `[${payload.agent_name}] result: ${payload.result}`;
  } else if (event_type === "done") {
    label = `Done: ${payload.result}`;
  } else if (event_type === "error") {
    label = `Error: ${payload.error}`;
  } else {
    label = JSON.stringify(payload);
  }

  const colorClass =
    event_type === "error"
      ? "text-red-400"
      : event_type === "done"
      ? "text-green-400"
      : event_type === "agent_result"
      ? "text-blue-300"
      : event_type === "delegation"
      ? "text-yellow-400"
      : "text-gray-300";

  return (
    <div className={clsx("font-mono text-xs leading-5 flex gap-2", colorClass)}>
      <span className="shrink-0 w-4">{icon}</span>
      <span className="whitespace-pre-wrap break-words">{label}</span>
    </div>
  );
}

export default function RunModal({
  teamId,
  teamName,
  onClose,
}: {
  teamId: string;
  teamName: string;
  onClose: () => void;
}) {
  const [task, setTask] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [hasError, setHasError] = useState(false);
  const logEndRef = useRef<HTMLDivElement>(null);
  const esRef = useRef<EventSource | null>(null);

  // Auto-scroll log to bottom
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [log]);

  // Cleanup SSE on unmount
  useEffect(() => {
    return () => {
      esRef.current?.close();
    };
  }, []);

  const startRun = async () => {
    if (!task.trim()) return;
    setIsStarting(true);
    setLog([]);
    setIsDone(false);
    setHasError(false);

    try {
      const newRun = await runsApi.create(teamId, task.trim());
      setRun(newRun);

      // Open SSE stream
      const es = new EventSource(runsApi.streamUrl(newRun.id));
      esRef.current = es;

      const handleEvent = (event_type: string, payload: Record<string, unknown>) => {
        setLog((prev) => [...prev, { event_type, payload }]);
        if (event_type === "done") {
          setIsDone(true);
          es.close();
        }
        if (event_type === "error") {
          setHasError(true);
          es.close();
        }
      };

      const eventTypes = ["agent_start", "delegation", "agent_result", "done", "error"];
      for (const et of eventTypes) {
        es.addEventListener(et, (e: MessageEvent) => {
          try {
            handleEvent(et, JSON.parse(e.data));
          } catch {
            handleEvent(et, { raw: e.data });
          }
        });
      }

      es.onerror = () => {
        setLog((prev) => [
          ...prev,
          { event_type: "error", payload: { error: "Stream connection lost." } },
        ]);
        setHasError(true);
        es.close();
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to start run";
      setLog([{ event_type: "error", payload: { error: msg } }]);
      setHasError(true);
    } finally {
      setIsStarting(false);
    }
  };

  const isRunning = run !== null && !isDone && !hasError;

  return (
    <Modal title={`Run board: ${teamName}`} onClose={onClose} size="lg">
      <div className="flex flex-col gap-4">
        {/* Task input */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1">Task</label>
          <textarea
            rows={3}
            className="w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-y"
            placeholder="Describe what you want the agent team to accomplish…"
            value={task}
            onChange={(e) => setTask(e.target.value)}
            disabled={isRunning || isStarting}
          />
        </div>

        {/* Start button */}
        <button
          onClick={startRun}
          disabled={!task.trim() || isRunning || isStarting}
          className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-500 text-white text-sm font-medium px-4 py-2 rounded-md transition-colors"
        >
          {isStarting ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Play size={14} />
          )}
          {isStarting ? "Starting…" : "Run"}
        </button>

        {/* Event log */}
        {log.length > 0 && (
          <div className="bg-gray-950 border border-gray-800 rounded-md p-3 max-h-80 overflow-y-auto">
            <div className="flex flex-col gap-1">
              {log.map((entry, i) => (
                <EventLine key={i} entry={entry} />
              ))}
              {isRunning && (
                <div className="flex items-center gap-2 text-gray-500 text-xs font-mono mt-1">
                  <Loader2 size={10} className="animate-spin" />
                  Running…
                </div>
              )}
            </div>
            <div ref={logEndRef} />
          </div>
        )}

        {/* Final status badge */}
        {isDone && (
          <div className="flex items-center gap-2 text-green-400 text-sm">
            <CheckCircle2 size={16} />
            Run completed successfully.
          </div>
        )}
        {hasError && (
          <div className="flex items-center gap-2 text-red-400 text-sm">
            <AlertCircle size={16} />
            Run encountered an error.
          </div>
        )}
      </div>
    </Modal>
  );
}
