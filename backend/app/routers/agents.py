import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.redis import get_redis
from app.models.agent import Agent
from app.schemas.agent import AgentCreate, AgentOut, AgentUpdate, AgentWithSubordinates

router = APIRouter(prefix="/agents", tags=["agents"])


@router.get("/", response_model=list[AgentOut])
async def list_agents(
    team_id: uuid.UUID | None = None,
    status: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    query = select(Agent).order_by(Agent.created_at)
    if team_id:
        query = query.where(Agent.team_id == team_id)
    if status:
        query = query.where(Agent.status == status)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{agent_id}", response_model=AgentWithSubordinates)
async def get_agent(agent_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Agent)
        .options(selectinload(Agent.subordinates))
        .where(Agent.id == agent_id)
    )
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    return agent


@router.post("/", response_model=AgentOut, status_code=status.HTTP_201_CREATED)
async def create_agent(payload: AgentCreate, db: AsyncSession = Depends(get_db)):
    agent = Agent(**payload.model_dump())
    db.add(agent)
    await db.flush()
    await db.refresh(agent)
    return agent


@router.patch("/{agent_id}", response_model=AgentOut)
async def update_agent(
    agent_id: uuid.UUID, payload: AgentUpdate, db: AsyncSession = Depends(get_db)
):
    agent = await db.get(Agent, agent_id)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(agent, field, value)

    await db.flush()
    await db.refresh(agent)

    # Publish status change event to Redis
    if "status" in updates:
        redis = await get_redis()
        if redis:
            await redis.publish(
                f"agent:{agent_id}:status",
                f'{{"agent_id": "{agent_id}", "status": "{agent.status}"}}',
            )

    return agent


@router.delete("/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_agent(agent_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    agent = await db.get(Agent, agent_id)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    await db.delete(agent)


@router.patch("/{agent_id}/status", response_model=AgentOut)
async def update_agent_status(
    agent_id: uuid.UUID,
    new_status: str,
    db: AsyncSession = Depends(get_db),
):
    """Lightweight endpoint for agents to self-report their status."""
    agent = await db.get(Agent, agent_id)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    agent.status = new_status
    await db.flush()
    await db.refresh(agent)

    redis = await get_redis()
    if redis:
        await redis.publish(
            f"agent:{agent_id}:status",
            f'{{"agent_id": "{agent_id}", "status": "{new_status}"}}',
        )
        await redis.setex(f"agent:{agent_id}:heartbeat", 60, new_status)

    return agent
