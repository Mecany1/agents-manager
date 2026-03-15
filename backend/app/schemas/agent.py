import uuid
from datetime import datetime

from pydantic import BaseModel

from app.models.agent import AgentStatus


class AgentBase(BaseModel):
    name: str
    agent_prompt: str | None = None
    title: str | None = None
    status: AgentStatus = AgentStatus.active
    config: dict = {}
    team_id: uuid.UUID | None = None
    parent_agent_id: uuid.UUID | None = None


class AgentCreate(AgentBase):
    pass


class AgentUpdate(BaseModel):
    name: str | None = None
    agent_prompt: str | None = None
    title: str | None = None
    status: AgentStatus | None = None
    config: dict | None = None
    team_id: uuid.UUID | None = None
    parent_agent_id: uuid.UUID | None = None


class AgentOut(AgentBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class AgentWithSubordinates(AgentOut):
    subordinates: list["AgentOut"] = []
