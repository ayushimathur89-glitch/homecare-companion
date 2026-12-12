"""Add opt-in email_nudges_enabled column to profiles.

Revision ID: 0002_email_nudges
Revises: 0001_initial
Create Date: 2026-12-12
"""
import sqlalchemy as sa
from alembic import op

revision = "0002_email_nudges"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "profiles",
        sa.Column("email_nudges_enabled", sa.Boolean(), nullable=False, server_default=sa.false()),
    )


def downgrade() -> None:
    op.drop_column("profiles", "email_nudges_enabled")
