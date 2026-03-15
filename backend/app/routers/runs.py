import asyncio
import json
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sse_starlette.sse import EventSourceResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.redis import get_redis
from app.models.run import Run, RunStatus
from app.schemas.run import RunCreate, RunOut
from app.services.orchestration import _channel, run_orchestration

router = APIRouter(prefix="/runs", tags=["runs"])


@router.post("/", response_model=RunOut, status_code=201)
async def create_run(
    payload: RunCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    run = Run(team_id=payload.team_id, task=payload.task, status=RunStatus.pending)
    db.add(run)
    await db.commit()
    await db.refresh(run)

    background_tasks.add_task(_orchestrate_in_background, run.id)

    return run


async def _orchestrate_in_background(run_id: uuid.UUID) -> None:
    """Run orchestration in a background task with its own DB session."""
    from app.core.database import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        await run_orchestration(run_id, db)


@router.get("/{run_id}", response_model=RunOut)
async def get_run(run_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    run = await db.get(Run, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    return run


@router.get("/{run_id}/stream")
async def stream_run_events(run_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    """SSE endpoint. Streams run events from Redis pub/sub until the run finishes."""
    run = await db.get(Run, run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")

    async def event_generator():
        redis = await get_redis()
        pubsub = redis.pubsub()
        channel = _channel(run_id)
        await pubsub.subscribe(channel)

        try:
            # If run is already done, just return its final state immediately
            if run.status in (RunStatus.completed, RunStatus.failed):
                event_type = "done" if run.status == RunStatus.completed else "error"
                payload = (
                    {"result": run.result}
                    if run.status == RunStatus.completed
                    else {"error": run.error}
                )
                yield {"event": event_type, "data": json.dumps(payload)}
                return

            while True:
                message = await asyncio.wait_for(pubsub.get_message(ignore_subscribe_messages=True), timeout=30.0)
                if message is None:
                    # Send keepalive comment
                    yield {"comment": "keepalive"}
                    continue

                data = json.loads(message["data"])
                event_type = data["event_type"]

                if event_type == "__done__":
                    break

                yield {"event": event_type, "data": json.dumps(data["payload"])}

                if event_type in ("done", "error"):
                    break

        except asyncio.TimeoutError:
            yield {"event": "error", "data": json.dumps({"error": "Stream timeout"})}
        finally:
            await pubsub.unsubscribe(channel)
            await pubsub.aclose()

    return EventSourceResponse(event_generator())
