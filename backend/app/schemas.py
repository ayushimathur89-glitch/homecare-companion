"""Pydantic request/response schemas (API contract)."""

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.services.catalog import CATEGORY_KEYS, HOME_TYPES, PROVIDER_TYPES, RECURRENCE_MONTHS

Priority = Literal["low", "medium", "high"]
ReminderStatus = Literal["upcoming", "completed", "postponed", "dismissed", "pending", "done"]
Urgency = Literal["routine", "soon", "urgent"]
SourceType = Literal["manual", "ai_assisted"]


def _check_category(v: str) -> str:
    if v not in CATEGORY_KEYS:
        raise ValueError("Unknown service category")
    return v


def _strip(v: Optional[str]) -> Optional[str]:
    if v is None:
        return None
    v = v.strip()
    return v or None


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------- profile
class ProfileOut(ORM):
    id: uuid.UUID
    email: Optional[str]
    full_name: Optional[str] = None
    display_name: Optional[str] = None
    city: Optional[str] = None
    home_type: Optional[str] = None
    configuration: Optional[str] = None
    preferences: Optional[str] = None
    onboarded: bool
    email_nudges_enabled: bool = False
    created_at: datetime


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, max_length=120)
    display_name: Optional[str] = Field(None, max_length=120)
    city: Optional[str] = Field(None, max_length=120)
    home_type: Optional[str] = None
    configuration: Optional[str] = Field(None, max_length=120)
    preferences: Optional[str] = Field(None, max_length=2000)
    onboarded: Optional[bool] = None
    email_nudges_enabled: Optional[bool] = None

    @field_validator("home_type")
    @classmethod
    def _ht(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in HOME_TYPES:
            raise ValueError("Unknown home type")
        return v

    _s = field_validator("full_name", "display_name", "city", "configuration", "preferences")(_strip)


# ---------------------------------------------------------------- homes
class HomeBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    home_type: str = "apartment"
    city: Optional[str] = Field(None, max_length=120)
    bedrooms: Optional[int] = Field(None, ge=0, le=50)
    bathrooms: Optional[int] = Field(None, ge=0, le=50)
    year_built: Optional[int] = Field(None, ge=1800, le=2100)
    notes: Optional[str] = Field(None, max_length=2000)

    @field_validator("home_type")
    @classmethod
    def _ht(cls, v: str) -> str:
        if v not in HOME_TYPES:
            raise ValueError("Unknown home type")
        return v

    _s = field_validator("city", "notes")(_strip)


class HomeCreate(HomeBase):
    pass


class HomeUpdate(HomeBase):
    pass


class HomeOut(ORM, HomeBase):
    id: uuid.UUID
    is_demo: bool
    created_at: datetime


# ---------------------------------------------------------------- appliances
class AssetBase(BaseModel):
    home_id: Optional[uuid.UUID] = None
    category: Optional[str] = None
    appliance_type: Optional[str] = None
    name: str = Field(..., min_length=1, max_length=120)
    brand: Optional[str] = Field(None, max_length=120)
    model: Optional[str] = Field(None, max_length=120)
    installed_on: Optional[date] = None
    installation_date: Optional[date] = None
    warranty_until: Optional[date] = None
    notes: Optional[str] = Field(None, max_length=2000)

    @model_validator(mode="after")
    def _normalise(self):
        cat = self.appliance_type or self.category or "other"
        _check_category(cat)
        self.appliance_type = cat
        self.category = cat
        dt = self.installation_date or self.installed_on
        self.installation_date = dt
        self.installed_on = dt
        return self

    _s = field_validator("brand", "model", "notes")(_strip)


class AssetCreate(AssetBase):
    pass


class AssetUpdate(AssetBase):
    pass


class AssetOut(ORM):
    id: uuid.UUID
    home_id: Optional[uuid.UUID]
    appliance_type: str
    category: str
    name: str
    brand: Optional[str]
    model: Optional[str]
    installation_date: Optional[date]
    installed_on: Optional[date]
    warranty_until: Optional[date]
    notes: Optional[str]
    is_demo: bool
    created_at: datetime


# ---------------------------------------------------------------- services
class ServiceBase(BaseModel):
    home_id: Optional[uuid.UUID] = None
    asset_id: Optional[uuid.UUID] = None
    appliance_id: Optional[uuid.UUID] = None
    category: str
    title: str = Field(..., min_length=1, max_length=200)
    service_date: Optional[date] = None
    approximate_date_text: Optional[str] = Field(None, max_length=120)
    description: Optional[str] = Field(None, max_length=4000)
    work_completed: Optional[str] = Field(None, max_length=4000)
    provider_type: str = "other"
    provider_name: Optional[str] = Field(None, max_length=160)
    provider_notes: Optional[str] = Field(None, max_length=4000)
    notes: Optional[str] = Field(None, max_length=4000)
    warranty_information: Optional[str] = Field(None, max_length=1000)
    warranty_until: Optional[date] = None
    cost: Optional[Decimal] = Field(None, ge=0, le=10_000_000)
    currency: str = Field("INR", min_length=3, max_length=3)
    rating: Optional[int] = Field(None, ge=1, le=5)
    source_type: SourceType = "manual"

    _c = field_validator("category")(_check_category)
    _s = field_validator(
        "approximate_date_text",
        "description",
        "work_completed",
        "provider_name",
        "provider_notes",
        "notes",
        "warranty_information",
    )(_strip)

    @field_validator("provider_type")
    @classmethod
    def _pt(cls, v: str) -> str:
        if v not in PROVIDER_TYPES:
            raise ValueError("Unknown provider type")
        return v

    @model_validator(mode="after")
    def _normalise(self):
        if self.service_date is None and not self.approximate_date_text:
            raise ValueError("Provide either service_date or approximate_date_text")
        self.appliance_id = self.appliance_id or self.asset_id
        self.asset_id = self.appliance_id
        self.provider_notes = self.provider_notes or self.notes
        self.notes = self.provider_notes
        self.work_completed = self.work_completed or self.title
        return self


class ServiceCreate(ServiceBase):
    create_reminder: bool = False
    reminder_due_date: Optional[date] = None


class ServiceUpdate(ServiceBase):
    pass


class ServiceOut(ORM):
    id: uuid.UUID
    home_id: Optional[uuid.UUID]
    appliance_id: Optional[uuid.UUID]
    asset_id: Optional[uuid.UUID]
    category: str
    title: str
    service_date: Optional[date]
    approximate_date_text: Optional[str]
    description: Optional[str]
    work_completed: Optional[str]
    provider_type: str
    provider_name: Optional[str]
    provider_notes: Optional[str]
    notes: Optional[str]
    warranty_information: Optional[str]
    warranty_until: Optional[date]
    cost: Optional[Decimal]
    currency: str
    rating: Optional[int]
    source_type: str
    is_demo: bool
    created_at: datetime


class ServiceCreateResult(BaseModel):
    service: ServiceOut
    reminder: Optional["ReminderOut"] = None


# ---------------------------------------------------------------- reminders
class ReminderBase(BaseModel):
    home_id: Optional[uuid.UUID] = None
    category: str
    title: str = Field(..., min_length=1, max_length=200)
    due_date: date
    recurrence: str = "none"
    description: Optional[str] = Field(None, max_length=2000)
    notes: Optional[str] = Field(None, max_length=2000)

    _c = field_validator("category")(_check_category)
    _s = field_validator("description", "notes")(_strip)

    @field_validator("recurrence")
    @classmethod
    def _rec(cls, v: str) -> str:
        if v not in RECURRENCE_MONTHS:
            raise ValueError("Unknown recurrence")
        return v

    @model_validator(mode="after")
    def _normalise(self):
        self.description = self.description or self.notes
        self.notes = self.description
        return self


class ReminderCreate(ReminderBase):
    pass


class ReminderUpdate(ReminderBase):
    pass


class ReminderOut(ORM):
    id: uuid.UUID
    home_id: Optional[uuid.UUID]
    suggestion_id: Optional[uuid.UUID]
    service_record_id: Optional[uuid.UUID]
    category: str
    title: str
    description: Optional[str]
    notes: Optional[str]
    due_date: date
    recurrence: str
    status: str
    source: str
    completed_at: Optional[datetime]
    is_demo: bool
    created_at: datetime


class SnoozeIn(BaseModel):
    days: int = Field(7, ge=1, le=365)


class CompleteResult(BaseModel):
    completed: ReminderOut
    next: Optional[ReminderOut] = None


# ---------------------------------------------------------------- suggestions
class SuggestionOut(ORM):
    id: uuid.UUID
    home_id: Optional[uuid.UUID]
    appliance_id: Optional[uuid.UUID]
    related_service_id: Optional[uuid.UUID]
    category: str
    title: str
    description: Optional[str]
    reason: str
    rationale: str
    suggested_timing: Optional[str]
    suggested_date: Optional[date]
    evidence_basis: str
    supporting_information: Optional[str] = None
    recommended_next_step: Optional[str] = None
    confidence_label: str
    priority: str
    status: str
    source: str
    model: Optional[str]
    created_at: datetime


class GenerateResult(BaseModel):
    suggestions: List[SuggestionOut]
    source: Literal["ai", "rules"]
    notice: Optional[str] = None


class AcceptSuggestionIn(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = Field(None, max_length=2000)
    due_date: Optional[date] = None
    recurrence: Optional[str] = None


# ---------------------------------------------------------------- prep briefs
class PrepBriefCreate(BaseModel):
    problem_description: str = Field(..., min_length=5, max_length=2000)
    category: Optional[str] = None
    home_id: Optional[uuid.UUID] = None
    asset_id: Optional[uuid.UUID] = None
    include_history: bool = True

    @field_validator("category")
    @classmethod
    def _c(cls, v: Optional[str]) -> Optional[str]:
        return _check_category(v) if v else None


class PrepBriefSave(BaseModel):
    home_id: Optional[uuid.UUID] = None
    asset_id: Optional[uuid.UUID] = None
    category: str
    title: str = Field(..., min_length=1, max_length=200)
    requirement: str = Field(..., min_length=1, max_length=2000)
    previous_work: Optional[str] = None
    questions_to_ask: List[str] = Field(default_factory=list)
    information_to_confirm: List[str] = Field(default_factory=list)
    urgency: Urgency = "routine"
    summary: str = Field(..., min_length=1, max_length=2000)
    content: Dict[str, Any] = Field(default_factory=dict)
    source: str = "rules"
    model: Optional[str] = None

    _c = field_validator("category")(_check_category)


class PrepBriefUpdate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    summary: str = Field(..., min_length=1, max_length=2000)
    questions_to_ask: List[str] = Field(default_factory=list)
    information_to_confirm: List[str] = Field(default_factory=list)


class PrepBriefDraftOut(BaseModel):
    home_id: Optional[uuid.UUID] = None
    asset_id: Optional[uuid.UUID] = None
    category: str
    title: str
    requirement: str
    previous_work: Optional[str] = None
    questions_to_ask: List[str]
    information_to_confirm: List[str]
    urgency: str
    summary: str
    content: Dict[str, Any]
    source: str
    model: Optional[str] = None
    notice: Optional[str] = None


class PrepBriefOut(ORM):
    id: uuid.UUID
    home_id: Optional[uuid.UUID]
    asset_id: Optional[uuid.UUID]
    appliance_id: Optional[uuid.UUID]
    category: str
    title: str
    requirement: str
    problem_description: str
    previous_work: Optional[str]
    questions_to_ask: List[str]
    information_to_confirm: List[str]
    urgency: str
    summary: str
    content: Dict[str, Any]
    source: str
    model: Optional[str]
    created_at: datetime


# ---------------------------------------------------------------- assistant
class ParseServiceIn(BaseModel):
    text: str = Field(..., min_length=3, max_length=1000)


class ParsedService(BaseModel):
    category: str
    title: str
    service_date: Optional[date] = None
    approximate_date_text: Optional[str] = None
    work_completed: Optional[str] = None
    provider_type: str = "other"
    provider_name: Optional[str] = None
    warranty_information: Optional[str] = None
    cost: Optional[Decimal] = None
    notes: Optional[str] = None
    missing_information: List[str] = Field(default_factory=list)


class NeedInterpretationIn(BaseModel):
    requirement: str = Field(..., min_length=5, max_length=2000)


class NeedInterpretationOut(BaseModel):
    likely_category: str
    clarified_problem: str
    missing_information: List[str] = Field(default_factory=list)
    safety_considerations: List[str] = Field(default_factory=list)
    source: Literal["ai", "rules"] = "rules"


# ---------------------------------------------------------------- dashboard / meta
class DashboardOut(BaseModel):
    profile: ProfileOut
    counts: Dict[str, int]
    spend_last_12_months: Decimal
    overdue: List[ReminderOut]
    upcoming: List[ReminderOut]
    recent_services: List[ServiceOut]
    suggestions: List[SuggestionOut]
    category_breakdown: List[Dict[str, Any]]
    has_demo_data: bool


class MetaOut(BaseModel):
    version: str
    ai_enabled: bool
    ai_model: Optional[str]
    email_enabled: bool = False
    categories: List[Dict[str, Any]]
    provider_types: Dict[str, str]
    recurrences: Dict[str, int]
    home_types: Dict[str, str]


ServiceCreateResult.model_rebuild()
