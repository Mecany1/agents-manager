"""rename agent description to agent_prompt

Revision ID: ecce7f75f91b
Revises: 51741ea549dc
Create Date: 2026-03-15 23:14:55.688030

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ecce7f75f91b'
down_revision: Union[str, None] = '51741ea549dc'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column("agents", "description", new_column_name="agent_prompt")


def downgrade() -> None:
    op.alter_column("agents", "agent_prompt", new_column_name="description")
