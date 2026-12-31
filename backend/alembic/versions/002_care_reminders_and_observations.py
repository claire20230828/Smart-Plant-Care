"""care reminder dates and observation tables

Revision ID: 002
Revises: 001
Create Date: 2026-10-27

"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "002"
down_revision: Union[str, Sequence[str], None] = "001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "plants",
        sa.Column("fertilizing_frequency_days", sa.Integer(), nullable=True),
    )
    op.add_column("plants", sa.Column("last_harvested_at", sa.Date(), nullable=True))
    op.add_column("plants", sa.Column("last_fertilized_at", sa.Date(), nullable=True))

    op.create_table(
        "observation_projects",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("plant_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("ai_diagnosis", sa.Text(), nullable=True),
        sa.Column("severity", sa.String(length=16), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("next_check_date", sa.Date(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "severity IN ('low', 'medium', 'high')",
            name="ck_observation_projects_severity",
        ),
        sa.CheckConstraint(
            "status IN ('active', 'resolved')",
            name="ck_observation_projects_status",
        ),
        sa.ForeignKeyConstraint(["plant_id"], ["plants.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_observation_projects_plant_id",
        "observation_projects",
        ["plant_id"],
    )
    op.create_index(
        "ix_observation_projects_status",
        "observation_projects",
        ["status"],
    )

    op.create_table(
        "observation_logs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("note", sa.Text(), nullable=False),
        sa.Column("image_url", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["observation_projects.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_observation_logs_project_id",
        "observation_logs",
        ["project_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_observation_logs_project_id", table_name="observation_logs")
    op.drop_table("observation_logs")
    op.drop_index("ix_observation_projects_status", table_name="observation_projects")
    op.drop_index("ix_observation_projects_plant_id", table_name="observation_projects")
    op.drop_table("observation_projects")
    op.drop_column("plants", "last_fertilized_at")
    op.drop_column("plants", "last_harvested_at")
    op.drop_column("plants", "fertilizing_frequency_days")
