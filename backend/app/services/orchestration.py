"""
Orchestration service: runs a team of agents using the Anthropic SDK.

Design:
- Root agent (no parent_agent_id, same team_id) receives the task.
- Each agent gets a tool per direct child for delegation.
- Leaf agents (no children) execute directly.
- Results bubble back up the tree.
- Events are emitted to Redis pub/sub for SSE streaming.
"""

import json
import uuid
from typing import Any

import anthropic
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.redis import get_redis
from app.models.agent import Agent, AgentStatus
from app.models.run import Run, RunEvent, RunStatus

REDIS_CHANNEL_PREFIX = "run"
DEFAULT_MODEL = "claude-opus-4-6"
MAX_TOKENS = 4096


def _channel(run_id: uuid.UUID) -> str:
    return f"{REDIS_CHANNEL_PREFIX}:{run_id}:events"


async def _set_agent_status(db: AsyncSession, agent: Agent, status: AgentStatus) -> None:
    agent.status = status
    await db.flush()


async def _emit(db: AsyncSession, run_id: uuid.UUID, event_type: str, payload: dict) -> None:
    """Persist a RunEvent and publish it to Redis."""
    event = RunEvent(run_id=run_id, event_type=event_type, payload=payload)
    db.add(event)
    await db.flush()

    redis = await get_redis()
    message = json.dumps({"event_type": event_type, "payload": payload})
    await redis.publish(_channel(run_id), message)


async def _load_team_agents(db: AsyncSession, team_id: uuid.UUID) -> list[Agent]:
    result = await db.execute(select(Agent).where(Agent.team_id == team_id))
    return list(result.scalars().all())


def _build_children_map(agents: list[Agent]) -> dict[uuid.UUID, list[Agent]]:
    children: dict[uuid.UUID, list[Agent]] = {}
    for agent in agents:
        pid = agent.parent_agent_id
        if pid not in children:
            children[pid] = []
        children[pid].append(agent)
    return children


def _build_system_prompt(agent: Agent) -> str:
    parts = [f"You are {agent.name}"]
    if agent.title:
        parts[0] += f", {agent.title}"
    parts[0] += "."
    if agent.agent_prompt:
        parts.append(agent.agent_prompt)
    return "\n\n".join(parts)


def _delegation_tools(children: list[Agent]) -> list[dict]:
    """Build Anthropic tool definitions for each child agent."""
    tools = []
    for child in children:
        tool_name = f"delegate_{child.id.hex[:12]}"
        description = f"Delegate a subtask to {child.name}"
        if child.title:
            description += f" ({child.title})"
        description += ". Provide a clear, self-contained task description."
        tools.append(
            {
                "name": tool_name,
                "description": description,
                "input_schema": {
                    "type": "object",
                    "properties": {
                        "task": {
                            "type": "string",
                            "description": "The specific task to delegate to this agent.",
                        }
                    },
                    "required": ["task"],
                },
            }
        )
    return tools


async def _run_agent(
    db: AsyncSession,
    run_id: uuid.UUID,
    agent: Agent,
    task: str,
    children_map: dict[uuid.UUID, list[Agent]],
    client: anthropic.AsyncAnthropic,
    depth: int = 0,
) -> str:
    """Recursively run an agent. Returns its result string."""
    try:
        await _emit(db, run_id, "agent_start", {
            "agent_id": str(agent.id),
            "agent_name": agent.name,
            "task": task,
            "depth": depth,
        })

        children = children_map.get(agent.id, [])
        tools = _delegation_tools(children)
        child_map = {f"delegate_{c.id.hex[:12]}": c for c in children}

        system_prompt = _build_system_prompt(agent)
        messages: list[dict[str, Any]] = [{"role": "user", "content": task}]

        # Agentic loop: keep going until the agent stops with end_turn or no tool calls
        while True:
            await _set_agent_status(db, agent, AgentStatus.running)

            kwargs: dict[str, Any] = {
                "model": DEFAULT_MODEL,
                "max_tokens": MAX_TOKENS,
                "system": system_prompt,
                "messages": messages,
            }
            if tools:
                kwargs["tools"] = tools

            response = await client.messages.create(**kwargs)

            # Collect assistant message content
            assistant_content: list[Any] = response.content
            messages.append({"role": "assistant", "content": assistant_content})

            if response.stop_reason == "end_turn" or not tools:
                # Extract the text result
                text_parts = [b.text for b in assistant_content if hasattr(b, "text")]
                result = "\n".join(text_parts).strip()
                await _emit(db, run_id, "agent_result", {
                    "agent_id": str(agent.id),
                    "agent_name": agent.name,
                    "result": result,
                    "depth": depth,
                })
                await _set_agent_status(db, agent, AgentStatus.idle)
                return result

            if response.stop_reason == "tool_use":
                # Switch to waiting while children execute
                await _set_agent_status(db, agent, AgentStatus.waiting)

                tool_results = []
                for block in assistant_content:
                    if block.type != "tool_use":
                        continue

                    tool_name = block.name
                    tool_input = block.input
                    subtask = tool_input.get("task", "")

                    if tool_name not in child_map:
                        tool_results.append({
                            "type": "tool_result",
                            "tool_use_id": block.id,
                            "content": f"Error: unknown tool {tool_name}",
                        })
                        continue

                    child_agent = child_map[tool_name]
                    await _emit(db, run_id, "delegation", {
                        "from_agent": agent.name,
                        "to_agent": child_agent.name,
                        "task": subtask,
                    })

                    child_result = await _run_agent(
                        db, run_id, child_agent, subtask, children_map, client, depth + 1
                    )
                    tool_results.append({
                        "type": "tool_result",
                        "tool_use_id": block.id,
                        "content": child_result,
                    })

                messages.append({"role": "user", "content": tool_results})
                continue

            # Unexpected stop reason — treat as done
            text_parts = [b.text for b in assistant_content if hasattr(b, "text")]
            result = "\n".join(text_parts).strip()
            await _emit(db, run_id, "agent_result", {
                "agent_id": str(agent.id),
                "agent_name": agent.name,
                "result": result,
                "depth": depth,
            })
            await _set_agent_status(db, agent, AgentStatus.idle)
            return result

    except Exception:
        await _set_agent_status(db, agent, AgentStatus.error)
        raise


async def run_orchestration(run_id: uuid.UUID, db: AsyncSession) -> None:
    """
    Main orchestration entry point. Loads the run, finds the root agent,
    runs the full agent tree, and updates the run record.
    """
    run = await db.get(Run, run_id)
    if not run:
        return

    run.status = RunStatus.running
    await db.flush()

    client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)

    try:
        agents = await _load_team_agents(db, run.team_id)
        if not agents:
            raise ValueError("No agents found for this team.")

        children_map = _build_children_map(agents)

        # Root agents: belong to team, no parent_agent_id
        roots = [a for a in agents if a.parent_agent_id is None]
        if not roots:
            raise ValueError("No root agent found (an agent with no parent).")

        root = roots[0]  # Take the first root agent

        result = await _run_agent(db, run_id, root, run.task, children_map, client)

        run.status = RunStatus.completed
        run.result = result
        await _emit(db, run_id, "done", {"result": result})

    except Exception as exc:
        error_msg = str(exc)
        run.status = RunStatus.failed
        run.error = error_msg
        await _emit(db, run_id, "error", {"error": error_msg})

    finally:
        await db.commit()

        # Signal stream end via Redis
        redis = await get_redis()
        await redis.publish(_channel(run_id), json.dumps({"event_type": "__done__", "payload": {}}))
