import uuid
from datetime import datetime

from pydantic import BaseModel


class TeamBase(BaseModel):
    name: str
    description: str | None = None
    parent_team_id: uuid.UUID | None = None


class TeamCreate(TeamBase):
    pass


class TeamUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    parent_team_id: uuid.UUID | None = None


class TeamOut(TeamBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class TeamWithChildren(TeamOut):
    sub_teams: list["TeamOut"] = []
