"""Complete HomeCare Companion PostgreSQL schema:
profiles, homes, appliances, service_records, maintenance_suggestions,
reminders, service_briefs and ai_activity_logs.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-12
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None

PortableJSONB = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")


def _timestamps():
    return [
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    ]


def _user_id():
    return sa.Column("user_id", sa.Uuid(), sa.ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False)


def upgrade() -> None:
    op.create_table(
        "profiles",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("email", sa.String(320)),
        sa.Column("full_name", sa.String(120)),
        sa.Column("city", sa.String(120)),
        sa.Column("home_type", sa.String(40)),
        sa.Column("configuration", sa.String(120)),
        sa.Column("preferences", sa.Text()),
        sa.Column("onboarded", sa.Boolean(), nullable=False, server_default=sa.false()),
        *_timestamps(),
        sa.CheckConstraint(
            "home_type IS NULL OR home_type IN ('apartment', 'independent_house', 'villa', 'other')",
            name="ck_profile_home_type",
        ),
    )

    op.create_table(
        "homes",
        sa.Column("id", sa.Uuid(), primary_key=True),
        _user_id(),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("home_type", sa.String(40), nullable=False, server_default="apartment"),
        sa.Column("city", sa.String(120)),
        sa.Column("bedrooms", sa.Integer()),
        sa.Column("bathrooms", sa.Integer()),
        sa.Column("year_built", sa.Integer()),
        sa.Column("notes", sa.Text()),
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
        *_timestamps(),
        sa.CheckConstraint(
            "home_type IN ('apartment', 'independent_house', 'villa', 'other')",
            name="ck_home_type",
        ),
    )
    op.create_index("ix_homes_user_id", "homes", ["user_id"])

    op.create_table(
        "appliances",
        sa.Column("id", sa.Uuid(), primary_key=True),
        _user_id(),
        sa.Column("home_id", sa.Uuid(), sa.ForeignKey("homes.id", ondelete="CASCADE")),
        sa.Column("appliance_type", sa.String(60), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("brand", sa.String(120)),
        sa.Column("model", sa.String(120)),
        sa.Column("installation_date", sa.Date()),
        sa.Column("warranty_until", sa.Date()),
        sa.Column("notes", sa.Text()),
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
        *_timestamps(),
    )
    op.create_index("ix_appliances_user_id", "appliances", ["user_id"])
    op.create_index("ix_appliances_home_id", "appliances", ["home_id"])
    op.create_index("ix_appliances_user_type", "appliances", ["user_id", "appliance_type"])

    op.create_table(
        "service_records",
        sa.Column("id", sa.Uuid(), primary_key=True),
        _user_id(),
        sa.Column("home_id", sa.Uuid(), sa.ForeignKey("homes.id", ondelete="CASCADE")),
        sa.Column("appliance_id", sa.Uuid(), sa.ForeignKey("appliances.id", ondelete="SET NULL")),
        sa.Column("category", sa.String(60), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("service_date", sa.Date()),
        sa.Column("approximate_date_text", sa.String(120)),
        sa.Column("description", sa.Text()),
        sa.Column("work_completed", sa.Text()),
        sa.Column("provider_type", sa.String(40), nullable=False, server_default="other"),
        sa.Column("provider_name", sa.String(160)),
        sa.Column("provider_notes", sa.Text()),
        sa.Column("warranty_information", sa.Text()),
        sa.Column("warranty_until", sa.Date()),
        sa.Column("cost", sa.Numeric(12, 2)),
        sa.Column("currency", sa.String(3), nullable=False, server_default="INR"),
        sa.Column("rating", sa.Integer()),
        sa.Column("source_type", sa.String(20), nullable=False, server_default="manual"),
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
        *_timestamps(),
        sa.CheckConstraint("rating IS NULL OR (rating >= 1 AND rating <= 5)", name="ck_service_rating_range"),
        sa.CheckConstraint("cost IS NULL OR cost >= 0", name="ck_service_cost_nonneg"),
        sa.CheckConstraint("source_type IN ('manual', 'ai_assisted')", name="ck_service_source_type"),
    )
    op.create_index("ix_service_records_user_id", "service_records", ["user_id"])
    op.create_index("ix_service_records_home_id", "service_records", ["home_id"])
    op.create_index("ix_service_records_appliance_id", "service_records", ["appliance_id"])
    op.create_index("ix_service_records_user_date", "service_records", ["user_id", "service_date"])
    op.create_index("ix_service_records_user_category", "service_records", ["user_id", "category"])

    op.create_table(
        "maintenance_suggestions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        _user_id(),
        sa.Column("home_id", sa.Uuid(), sa.ForeignKey("homes.id", ondelete="CASCADE")),
        sa.Column("appliance_id", sa.Uuid(), sa.ForeignKey("appliances.id", ondelete="SET NULL")),
        sa.Column("related_service_id", sa.Uuid(), sa.ForeignKey("service_records.id", ondelete="SET NULL")),
        sa.Column("category", sa.String(60), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("priority", sa.String(10), nullable=False, server_default="medium"),
        sa.Column("suggested_timing", sa.String(120)),
        sa.Column("suggested_date", sa.Date()),
        sa.Column("evidence_basis", sa.String(40), nullable=False, server_default="general_guidance"),
        sa.Column("supporting_information", sa.Text()),
        sa.Column("recommended_next_step", sa.String(240)),
        sa.Column("confidence_label", sa.String(20), nullable=False, server_default="medium"),
        sa.Column("source", sa.String(20), nullable=False, server_default="rules"),
        sa.Column("model", sa.String(60)),
        sa.Column("status", sa.String(20), nullable=False, server_default="suggested"),
        *_timestamps(),
        sa.CheckConstraint("priority IN ('low', 'medium', 'high')", name="ck_suggestion_priority"),
        sa.CheckConstraint(
            "status IN ('suggested', 'accepted', 'dismissed', 'completed')",
            name="ck_suggestion_status",
        ),
        sa.CheckConstraint(
            "evidence_basis IN ('user_records', 'general_guidance', 'requires_confirmation')",
            name="ck_suggestion_evidence_basis",
        ),
    )
    op.create_index("ix_maintenance_suggestions_user_id", "maintenance_suggestions", ["user_id"])
    op.create_index("ix_maintenance_suggestions_appliance_id", "maintenance_suggestions", ["appliance_id"])
    op.create_index("ix_maintenance_suggestions_related_service_id", "maintenance_suggestions", ["related_service_id"])
    op.create_index("ix_suggestions_user_status", "maintenance_suggestions", ["user_id", "status"])

    op.create_table(
        "reminders",
        sa.Column("id", sa.Uuid(), primary_key=True),
        _user_id(),
        sa.Column("home_id", sa.Uuid(), sa.ForeignKey("homes.id", ondelete="CASCADE")),
        sa.Column("suggestion_id", sa.Uuid(), sa.ForeignKey("maintenance_suggestions.id", ondelete="SET NULL")),
        sa.Column("service_record_id", sa.Uuid(), sa.ForeignKey("service_records.id", ondelete="SET NULL")),
        sa.Column("category", sa.String(60), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("description", sa.Text()),
        sa.Column("due_date", sa.Date(), nullable=False),
        sa.Column("recurrence", sa.String(20), nullable=False, server_default="none"),
        sa.Column("status", sa.String(20), nullable=False, server_default="upcoming"),
        sa.Column("source", sa.String(20), nullable=False, server_default="user"),
        sa.Column("completed_at", sa.DateTime(timezone=True)),
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.false()),
        *_timestamps(),
        sa.CheckConstraint(
            "status IN ('upcoming', 'completed', 'postponed', 'dismissed')",
            name="ck_reminder_status",
        ),
        sa.CheckConstraint(
            "recurrence IN ('none', 'monthly', 'quarterly', 'half_yearly', 'yearly')",
            name="ck_reminder_recurrence",
        ),
    )
    op.create_index("ix_reminders_user_id", "reminders", ["user_id"])
    op.create_index("ix_reminders_home_id", "reminders", ["home_id"])
    op.create_index("ix_reminders_suggestion_id", "reminders", ["suggestion_id"])
    op.create_index("ix_reminders_user_status_due", "reminders", ["user_id", "status", "due_date"])

    op.create_table(
        "service_briefs",
        sa.Column("id", sa.Uuid(), primary_key=True),
        _user_id(),
        sa.Column("home_id", sa.Uuid(), sa.ForeignKey("homes.id", ondelete="SET NULL")),
        sa.Column("appliance_id", sa.Uuid(), sa.ForeignKey("appliances.id", ondelete="SET NULL")),
        sa.Column("category", sa.String(60), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("requirement", sa.Text(), nullable=False),
        sa.Column("previous_work", sa.Text()),
        sa.Column("questions_to_ask", PortableJSONB, nullable=False),
        sa.Column("information_to_confirm", PortableJSONB, nullable=False),
        sa.Column("urgency", sa.String(20), nullable=False, server_default="routine"),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("content", PortableJSONB, nullable=False),
        sa.Column("source", sa.String(20), nullable=False, server_default="rules"),
        sa.Column("model", sa.String(60)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_service_briefs_user_id", "service_briefs", ["user_id"])
    op.create_index("ix_service_briefs_user_created", "service_briefs", ["user_id", "created_at"])

    op.create_table(
        "ai_activity_logs",
        sa.Column("id", sa.Uuid(), primary_key=True),
        _user_id(),
        sa.Column("feature_name", sa.String(60), nullable=False),
        sa.Column("model_name", sa.String(60), nullable=False),
        sa.Column("input_summary", sa.String(500), nullable=False),
        sa.Column("output_summary", sa.String(500)),
        sa.Column("status", sa.String(20), nullable=False, server_default="success"),
        sa.Column("prompt_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("completion_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('success', 'fallback', 'rate_limited', 'error')",
            name="ck_ai_activity_status",
        ),
    )
    op.create_index("ix_ai_activity_logs_user_id", "ai_activity_logs", ["user_id"])
    op.create_index("ix_ai_activity_logs_user_created", "ai_activity_logs", ["user_id", "created_at"])


def downgrade() -> None:
    for table in (
        "ai_activity_logs",
        "service_briefs",
        "reminders",
        "maintenance_suggestions",
        "service_records",
        "appliances",
        "homes",
        "profiles",
    ):
        op.drop_table(table)
