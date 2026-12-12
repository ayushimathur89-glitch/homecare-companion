"""End-to-end scenario tests for fellowship mentor evaluation (Scenarios 1-6 & 8)."""

import json
from datetime import date, timedelta
from types import SimpleNamespace

import openai
from sqlalchemy.exc import OperationalError

from app.core.config import get_settings
from app.core.db import get_db
from app.main import app
from tests.conftest import make_token


def _mock_openai_sequence(monkeypatch, responses):
    idx = {"i": 0}

    class FakeCompletions:
        def create(self, **kwargs):
            payload = responses[min(idx["i"], len(responses) - 1)]
            idx["i"] += 1
            if isinstance(payload, Exception):
                raise payload
            return SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(payload)))],
                usage=SimpleNamespace(prompt_tokens=100, completion_tokens=60),
            )

    class FakeOpenAI:
        def __init__(self, **kwargs):
            self.chat = SimpleNamespace(completions=FakeCompletions())

    monkeypatch.setattr(get_settings(), "openai_api_key", "sk-test-scenarios")
    monkeypatch.setattr(openai, "OpenAI", FakeOpenAI)


def test_scenario_1_new_user_onboarding_and_dashboard(alice):
    dash0 = alice.get("/api/dashboard").json()
    assert dash0["counts"]["services"] == 0
    assert dash0["counts"]["assets"] == 0
    assert dash0["counts"]["pending_reminders"] == 0

    prof = alice.patch(
        "/api/me",
        json={"full_name": "Meera", "city": "Bengaluru", "home_type": "apartment", "configuration": "2 BHK", "onboarded": True},
    )
    assert prof.status_code == 200 and prof.json()["onboarded"] is True

    home = alice.post("/api/homes", json={"name": "Indiranagar 2BHK", "home_type": "apartment", "bedrooms": 2, "bathrooms": 2}).json()
    ac = alice.post("/api/assets", json={"home_id": home["id"], "appliance_type": "ac_service", "name": "Living Room AC", "brand": "Daikin"}).json()
    ro = alice.post("/api/assets", json={"home_id": home["id"], "appliance_type": "water_purifier", "name": "Kitchen RO"}).json()
    assert ac["id"] and ro["id"]

    dash1 = alice.get("/api/dashboard").json()
    assert dash1["profile"]["full_name"] == "Meera"
    assert dash1["counts"]["homes"] == 1
    assert dash1["counts"]["assets"] == 2
    assert dash1["counts"]["services"] == 0


def test_scenario_2_service_history_ai_extract_edit_save(alice, monkeypatch):
    _mock_openai_sequence(
        monkeypatch,
        [
            {
                "category": "ac_service",
                "title": "AC servicing",
                "service_date": None,
                "approximate_date_text": "April, year unknown",
                "work_completed": "Filter cleaning and cooling check",
                "provider_type": "urban_company",
                "provider_name": None,
                "warranty_information": None,
                "cost": 599,
                "notes": "Technician cleaned filters and checked cooling.",
                "missing_information": ["Exact date", "Warranty status"],
            }
        ],
    )

    draft = alice.post(
        "/api/assistant/parse-service",
        json={"text": "Had my AC serviced around April by Urban Company for 599. Technician cleaned filters and checked cooling."},
    ).json()
    assert draft["approximate_date_text"] == "April, year unknown"
    assert draft["service_date"] is None

    # User reviews & edits before saving
    saved = alice.post(
        "/api/services",
        json={
            "category": draft["category"],
            "title": "Split AC filter & cooling check",
            "approximate_date_text": draft["approximate_date_text"],
            "work_completed": draft["work_completed"],
            "provider_type": draft["provider_type"],
            "cost": draft["cost"],
            "notes": draft["notes"],
            "source_type": "ai_assisted",
        },
    )
    assert saved.status_code == 201
    svc_id = saved.json()["service"]["id"]

    # Persists on reload
    listed = alice.get("/api/services").json()
    assert any(s["id"] == svc_id and s["title"] == "Split AC filter & cooling check" for s in listed)


def test_scenario_3_ai_maintenance_plan_dismiss_and_accept(alice, monkeypatch):
    home = alice.post("/api/homes", json={"name": "Home", "home_type": "apartment"}).json()
    alice.post(
        "/api/services",
        json={"home_id": home["id"], "category": "ac_service", "title": "AC service", "service_date": "2026-04-01"},
    )
    _mock_openai_sequence(
        monkeypatch,
        [
            {
                "suggestions": [
                    {
                        "category": "ac_service",
                        "title": "Consider AC filter check",
                        "reason": "Last AC service was on 01 Apr 2026.",
                        "suggested_timing": "Before summer",
                        "suggested_date": "2027-02-15",
                        "priority": "medium",
                        "home_id": home["id"],
                        "evidence_basis": "user_records",
                        "supporting_information": "Service logged on 2026-04-01",
                        "confidence_label": "high",
                        "recommended_next_step": "Set a reminder",
                    },
                    {
                        "category": "painting",
                        "title": "Post-monsoon wall check",
                        "reason": "General seasonal check for dampness.",
                        "suggested_timing": "Next month",
                        "suggested_date": "2027-01-20",
                        "priority": "low",
                        "home_id": None,
                        "evidence_basis": "general_guidance",
                        "supporting_information": "General guidance",
                        "confidence_label": "low",
                        "recommended_next_step": "Dismiss if not needed",
                    },
                ]
            }
        ],
    )

    plan = alice.post("/api/suggestions/generate").json()
    assert len(plan["suggestions"]) == 2
    ac_sug, paint_sug = plan["suggestions"]
    assert ac_sug["evidence_basis"] == "user_records"
    assert paint_sug["evidence_basis"] == "general_guidance"

    # Dismiss one
    assert alice.post(f"/api/suggestions/{paint_sug['id']}/dismiss").json()["status"] == "dismissed"

    # Accept & convert another to reminder
    rem = alice.post(
        f"/api/suggestions/{ac_sug['id']}/accept",
        json={"title": "Book AC checkup", "due_date": "2027-02-20"},
    ).json()
    assert rem["title"] == "Book AC checkup"
    assert rem["due_date"] == "2027-02-20"


def test_scenario_4_reminders_lifecycle_and_dashboard(alice):
    due1 = (date.today() + timedelta(days=5)).isoformat()
    due2 = (date.today() + timedelta(days=10)).isoformat()

    rem = alice.post("/api/reminders", json={"category": "water_purifier", "title": "RO check", "due_date": due1}).json()
    assert alice.get("/api/dashboard").json()["counts"]["pending_reminders"] == 1

    edited = alice.put(
        f"/api/reminders/{rem['id']}",
        json={"category": "water_purifier", "title": "RO membrane & TDS check", "due_date": due2, "recurrence": "none"},
    ).json()
    assert edited["due_date"] == due2 and edited["title"] == "RO membrane & TDS check"

    done = alice.post(f"/api/reminders/{rem['id']}/complete").json()
    assert done["completed"]["status"] == "completed"
    assert alice.get("/api/dashboard").json()["counts"]["pending_reminders"] == 0


def test_scenario_5_service_brief_with_history(alice):
    alice.post(
        "/api/services",
        json={"category": "ac_service", "title": "AC jet wash", "service_date": "2026-05-01", "provider_type": "urban_company"},
    )
    draft = alice.post(
        "/api/prep-briefs/generate",
        json={"problem_description": "AC is making a rattling noise", "include_history": True},
    ).json()
    assert "AC jet wash" in (draft["previous_work"] or "")
    assert draft["questions_to_ask"] and draft["information_to_confirm"]

    saved = alice.post("/api/prep-briefs/save", json=draft).json()
    assert saved["id"]


def test_scenario_6_privacy_isolation_and_delete(alice, bob, client):
    svc = alice.post("/api/services", json={"category": "plumbing", "title": "Tap fix", "service_date": "2026-06-01"}).json()["service"]
    assert bob.get(f"/api/services/{svc['id']}").status_code == 404
    assert alice.delete(f"/api/services/{svc['id']}").status_code == 204
    assert alice.get(f"/api/services/{svc['id']}").status_code == 404

    # Delete all data
    alice.post("/api/demo")
    assert alice.delete("/api/me/data").status_code == 204
    assert alice.get("/api/dashboard").json()["counts"]["services"] == 0

    # Protected routes reject unauthenticated access
    assert client.get("/api/dashboard").status_code == 401


def test_scenario_8_failure_handling(alice, client, monkeypatch):
    # 1. Missing OpenAI key
    monkeypatch.setattr(get_settings(), "openai_api_key", None)
    assert alice.post("/api/assistant/parse-service", json={"text": "AC serviced"}).status_code == 503
    assert alice.post("/api/suggestions/generate").json()["source"] == "rules"

    # 2. API timeout -> graceful fallback on suggestions, 503 on parse-service
    _mock_openai_sequence(monkeypatch, [TimeoutError("OpenAI timed out")])
    assert alice.post("/api/assistant/parse-service", json={"text": "AC serviced"}).status_code == 503
    _mock_openai_sequence(monkeypatch, [TimeoutError("OpenAI timed out")])
    sug = alice.post("/api/suggestions/generate").json()
    assert sug["source"] == "rules" and sug["notice"]

    # 3. Invalid input
    assert alice.post("/api/services", json={"category": "invalid", "title": "x"}).status_code == 422

    # 4. Expired authentication
    expired = make_token(exp_in=-60)
    assert client.get("/api/me", headers={"Authorization": f"Bearer {expired}"}).status_code == 401

    # 5. Database unavailability
    def broken_db():
        class BrokenSession:
            def execute(self, *a, **kw):
                raise OperationalError("SELECT 1", {}, Exception("connection refused"))

            def close(self):
                pass

        yield BrokenSession()

    app.dependency_overrides[get_db] = broken_db
    try:
        health = client.get("/api/health")
        assert health.status_code == 503
        assert "connection refused" not in health.text
    finally:
        app.dependency_overrides.clear()
