"""SQLAlchemy ORM models for HomeCare Companion.

All user-owned tables carry ``user_id`` (derived from the validated Supabase
auth token, never trusted from client payloads) and cascade-delete with
``profiles``. JSONB is used on PostgreSQL with a portable JSON fallback for
SQLite-based automated tests.
"""

import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, List, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base

PortableJSONB = JSON().with_variant(JSONB(), "postgresql")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )


def _user_fk() -> Any:
    return mapped_column(Uuid, ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)


class Profile(TimestampMixin, Base):
    """1. USERS / PROFILES — linked 1:1 to Supabase Auth ``sub``."""

    __tablename__ = "profiles"
    __table_args__ = (
        CheckConstraint(
            "home_type IS NULL OR home_type IN ('apartment', 'independent_house', 'villa', 'other')",
            name="ck_profile_home_type",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    email: Mapped[Optional[str]] = mapped_column(String(320))
    full_name: Mapped[Optional[str]] = mapped_column(String(120))
    city: Mapped[Optional[str]] = mapped_column(String(120))
    home_type: Mapped[Optional[str]] = mapped_column(String(40))
    configuration: Mapped[Optional[str]] = mapped_column(String(120))
    preferences: Mapped[Optional[str]] = mapped_column(Text)
    onboarded: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    email_nudges_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    @property
    def display_name(self) -> Optional[str]:
        return self.full_name

    @display_name.setter
    def display_name(self, value: Optional[str]) -> None:
        self.full_name = value


class Home(TimestampMixin, Base):
    """Optional multi-property grouping for households managing more than one home."""

    __tablename__ = "homes"
    __table_args__ = (
        CheckConstraint(
            "home_type IN ('apartment', 'independent_house', 'villa', 'other')",
            name="ck_home_type",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = _user_fk()
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    home_type: Mapped[str] = mapped_column(String(40), default="apartment", nullable=False)
    city: Mapped[Optional[str]] = mapped_column(String(120))
    bedrooms: Mapped[Optional[int]] = mapped_column(Integer)
    bathrooms: Mapped[Optional[int]] = mapped_column(Integer)
    year_built: Mapped[Optional[int]] = mapped_column(Integer)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    appliances: Mapped[List["Appliance"]] = relationship(
        back_populates="home", cascade="all, delete-orphan", passive_deletes=True
    )


class Appliance(TimestampMixin, Base):
    """2. APPLIANCES — user-owned appliances and home fixtures."""

    __tablename__ = "appliances"
    __table_args__ = (Index("ix_appliances_user_type", "user_id", "appliance_type"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = _user_fk()
    home_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("homes.id", ondelete="CASCADE"), index=True
    )
    appliance_type: Mapped[str] = mapped_column(String(60), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    brand: Mapped[Optional[str]] = mapped_column(String(120))
    model: Mapped[Optional[str]] = mapped_column(String(120))
    installation_date: Mapped[Optional[date]] = mapped_column(Date)
    warranty_until: Mapped[Optional[date]] = mapped_column(Date)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    home: Mapped[Optional[Home]] = relationship(back_populates="appliances")

    @property
    def category(self) -> str:
        return self.appliance_type

    @property
    def installed_on(self) -> Optional[date]:
        return self.installation_date


class ServiceRecord(TimestampMixin, Base):
    """3. SERVICE_RECORDS — completed household services."""

    __tablename__ = "service_records"
    __table_args__ = (
        Index("ix_service_records_user_date", "user_id", "service_date"),
        Index("ix_service_records_user_category", "user_id", "category"),
        CheckConstraint("rating IS NULL OR (rating >= 1 AND rating <= 5)", name="ck_service_rating_range"),
        CheckConstraint("cost IS NULL OR cost >= 0", name="ck_service_cost_nonneg"),
        CheckConstraint("source_type IN ('manual', 'ai_assisted')", name="ck_service_source_type"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = _user_fk()
    home_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("homes.id", ondelete="CASCADE"), index=True)
    appliance_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("appliances.id", ondelete="SET NULL"), index=True
    )
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    service_date: Mapped[Optional[date]] = mapped_column(Date)
    approximate_date_text: Mapped[Optional[str]] = mapped_column(String(120))
    description: Mapped[Optional[str]] = mapped_column(Text)
    work_completed: Mapped[Optional[str]] = mapped_column(Text)
    provider_type: Mapped[str] = mapped_column(String(40), default="other", nullable=False)
    provider_name: Mapped[Optional[str]] = mapped_column(String(160))
    provider_notes: Mapped[Optional[str]] = mapped_column(Text)
    warranty_information: Mapped[Optional[str]] = mapped_column(Text)
    warranty_until: Mapped[Optional[date]] = mapped_column(Date)
    cost: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    rating: Mapped[Optional[int]] = mapped_column(Integer)
    source_type: Mapped[str] = mapped_column(String(20), default="manual", nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    @property
    def asset_id(self) -> Optional[uuid.UUID]:
        return self.appliance_id

    @property
    def notes(self) -> Optional[str]:
        return self.provider_notes or self.description


class MaintenanceSuggestion(TimestampMixin, Base):
    """4. MAINTENANCE_SUGGESTIONS — AI or rule-based maintenance recommendations."""

    __tablename__ = "maintenance_suggestions"
    __table_args__ = (
        Index("ix_suggestions_user_status", "user_id", "status"),
        CheckConstraint("priority IN ('low', 'medium', 'high')", name="ck_suggestion_priority"),
        CheckConstraint(
            "status IN ('suggested', 'accepted', 'dismissed', 'completed')",
            name="ck_suggestion_status",
        ),
        CheckConstraint(
            "evidence_basis IN ('user_records', 'general_guidance', 'requires_confirmation')",
            name="ck_suggestion_evidence_basis",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = _user_fk()
    home_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("homes.id", ondelete="CASCADE"))
    appliance_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("appliances.id", ondelete="SET NULL"), index=True
    )
    related_service_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("service_records.id", ondelete="SET NULL"), index=True
    )
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    priority: Mapped[str] = mapped_column(String(10), default="medium", nullable=False)
    suggested_timing: Mapped[Optional[str]] = mapped_column(String(120))
    suggested_date: Mapped[Optional[date]] = mapped_column(Date)
    evidence_basis: Mapped[str] = mapped_column(String(40), default="general_guidance", nullable=False)
    supporting_information: Mapped[Optional[str]] = mapped_column(Text)
    recommended_next_step: Mapped[Optional[str]] = mapped_column(String(240))
    confidence_label: Mapped[str] = mapped_column(String(20), default="medium", nullable=False)
    source: Mapped[str] = mapped_column(String(20), default="rules", nullable=False)
    model: Mapped[Optional[str]] = mapped_column(String(60))
    status: Mapped[str] = mapped_column(String(20), default="suggested", nullable=False)

    @property
    def rationale(self) -> str:
        return self.reason


class Reminder(TimestampMixin, Base):
    """5. REMINDERS — user-confirmed maintenance reminders."""

    __tablename__ = "reminders"
    __table_args__ = (
        Index("ix_reminders_user_status_due", "user_id", "status", "due_date"),
        CheckConstraint(
            "status IN ('upcoming', 'completed', 'postponed', 'dismissed')",
            name="ck_reminder_status",
        ),
        CheckConstraint(
            "recurrence IN ('none', 'monthly', 'quarterly', 'half_yearly', 'yearly')",
            name="ck_reminder_recurrence",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = _user_fk()
    home_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("homes.id", ondelete="CASCADE"), index=True)
    suggestion_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("maintenance_suggestions.id", ondelete="SET NULL"), index=True
    )
    service_record_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("service_records.id", ondelete="SET NULL")
    )
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    recurrence: Mapped[str] = mapped_column(String(20), default="none", nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="upcoming", nullable=False)
    source: Mapped[str] = mapped_column(String(20), default="user", nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    @property
    def notes(self) -> Optional[str]:
        return self.description


class ServiceBrief(Base):
    """6. SERVICE_BRIEFS — preparation briefs for upcoming household visits."""

    __tablename__ = "service_briefs"
    __table_args__ = (Index("ix_service_briefs_user_created", "user_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = _user_fk()
    home_id: Mapped[Optional[uuid.UUID]] = mapped_column(Uuid, ForeignKey("homes.id", ondelete="SET NULL"))
    appliance_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("appliances.id", ondelete="SET NULL")
    )
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    requirement: Mapped[str] = mapped_column(Text, nullable=False)
    previous_work: Mapped[Optional[str]] = mapped_column(Text)
    questions_to_ask: Mapped[list] = mapped_column(PortableJSONB, default=list, nullable=False)
    information_to_confirm: Mapped[list] = mapped_column(PortableJSONB, default=list, nullable=False)
    urgency: Mapped[str] = mapped_column(String(20), default="routine", nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    content: Mapped[dict] = mapped_column(PortableJSONB, default=dict, nullable=False)
    source: Mapped[str] = mapped_column(String(20), default="rules", nullable=False)
    model: Mapped[Optional[str]] = mapped_column(String(60))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    @property
    def asset_id(self) -> Optional[uuid.UUID]:
        return self.appliance_id

    @property
    def problem_description(self) -> str:
        return self.requirement


class AIActivityLog(Base):
    """7. AI_ACTIVITY_LOGS — audit & cost-control log (never stores keys or tokens)."""

    __tablename__ = "ai_activity_logs"
    __table_args__ = (
        Index("ix_ai_activity_logs_user_created", "user_id", "created_at"),
        CheckConstraint(
            "status IN ('success', 'fallback', 'rate_limited', 'error')",
            name="ck_ai_activity_status",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = _user_fk()
    feature_name: Mapped[str] = mapped_column(String(60), nullable=False)
    model_name: Mapped[str] = mapped_column(String(60), nullable=False)
    input_summary: Mapped[str] = mapped_column(String(500), nullable=False)
    output_summary: Mapped[Optional[str]] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(20), default="success", nullable=False)
    prompt_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    completion_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


# Backwards-compatible aliases used by existing imports
Asset = Appliance
Suggestion = MaintenanceSuggestion
PrepBrief = ServiceBrief
AIUsage = AIActivityLog
