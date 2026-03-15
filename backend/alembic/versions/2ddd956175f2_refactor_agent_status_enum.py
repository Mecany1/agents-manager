"""refactor_agent_status_enum

Revision ID: 2ddd956175f2
Revises: 0afbef230e1b
Create Date: 2026-03-15 23:56:41.311774

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '2ddd956175f2'
down_revision: Union[str, None] = '0afbef230e1b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TYPE agentstatus RENAME TO agentstatus_old")
    op.execute("CREATE TYPE agentstatus AS ENUM ('idle', 'running', 'waiting', 'error')")
    op.execute(
        """
        ALTER TABLE agents
        ALTER COLUMN status TYPE agentstatus
        USING (
            CASE status::text
                WHEN 'active'  THEN 'idle'
                WHEN 'idle'    THEN 'idle'
                WHEN 'busy'    THEN 'running'
                WHEN 'offline' THEN 'idle'
                ELSE 'idle'
            END
        )::agentstatus
        """
    )
    op.execute("ALTER TABLE agents ALTER COLUMN status SET DEFAULT 'idle'")
    op.execute("DROP TYPE agentstatus_old")


def downgrade() -> None:
    op.execute("ALTER TYPE agentstatus RENAME TO agentstatus_new")
    op.execute("CREATE TYPE agentstatus AS ENUM ('active', 'idle', 'busy', 'offline')")
    op.execute(
        """
        ALTER TABLE agents
        ALTER COLUMN status TYPE agentstatus
        USING (
            CASE status::text
                WHEN 'running' THEN 'busy'
                WHEN 'waiting' THEN 'busy'
                WHEN 'error'   THEN 'offline'
                ELSE 'idle'
            END
        )::agentstatus
        """
    )
    op.execute("ALTER TABLE agents ALTER COLUMN status SET DEFAULT 'active'")
    op.execute("DROP TYPE agentstatus_new")
