import uuid
from datetime import datetime

from pydantic import BaseModel

from app.models.run import RunStatus


class RunCreate(BaseModel):
    team_id: uuid.UUID
    task: str


class RunEventOut(BaseModel):
    id: uuid.UUID
    run_id: uuid.UUID
    event_type: str
    payload: dict
    created_at: datetime

    model_config = {"from_attributes": True}


class RunOut(BaseModel):
    id: uuid.UUID
    team_id: uuid.UUID
    task: str
    status: RunStatus
    result: str | None
    error: str | None
    created_at: datetime
    updated_at: datetime
    events: list[RunEventOut] = []

    model_config = {"from_attributes": True}
