from datetime import date, timedelta

import pytest

from app.core.config import get_settings
from app.services import ai_client
from app.services.dates import add_months
from tests.conftest import make_token


# ----------------------------------------------------------------- auth
def test_public_endpoints(client):
    assert client.get("/api/health").json() == {"status": "ok", "database": "connected"}
    meta = client.get("/api/meta").json()
    assert meta["ai_enabled"] is False
    assert any(c["key"] == "ac_service" for c in meta["categories"])


def test_request_size_limit_and_security_headers(client):
    res = client.get("/api/health")
    assert res.headers["X-Content-Type-Options"] == "nosniff"
    assert res.headers["X-Frame-Options"] == "DENY"
    assert res.headers["Cache-Control"] == "no-store"

    oversized = "x" * (1_048_576 + 100)
    big = client.post("/api/services", content=oversized, headers={"Content-Type": "application/json"})
    assert big.status_code == 413


@pytest.mark.parametrize(
    "token",
    [
        None,
        "not-a-jwt",
        make_token(secret="wrong-secret-wrong-secret-wrong-secret!!"),
        make_token(exp_in=-10),
        make_token(aud="anon"),
        make_token(iss="https://evil.example.com/auth/v1"),
        make_token(role="anon"),
    ],
)
def test_rejects_bad_tokens(client, token):
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    assert client.get("/api/me", headers=headers).status_code == 401


def test_profile_created_and_editable(alice):
    r = alice.get("/api/me")
    assert r.status_code == 200
    assert r.json()["email"] == "alice@example.com"
    r = alice.patch(
        "/api/me",
        json={
            "full_name": "Alice",
            "city": "Pune",
            "home_type": "apartment",
            "configuration": "2 BHK, 2 bathrooms",
            "preferences": "Pet-safe products only",
            "onboarded": True,
        },
    )
    assert r.status_code == 200
    data = r.json()
    assert data["full_name"] == "Alice"
    assert data["home_type"] == "apartment"
    assert data["configuration"] == "2 BHK, 2 bathrooms"
    assert data["preferences"] == "Pet-safe products only"
    assert data["onboarded"] is True


# ----------------------------------------------------------------- isolation
def test_user_data_isolation(alice, bob):
    home = alice.post("/api/homes", json={"name": "Flat", "home_type": "apartment"}).json()
    asset = alice.post(
        "/api/assets",
        json={"home_id": home["id"], "appliance_type": "ac_service", "name": "Split AC", "brand": "Daikin"},
    ).json()
    svc = alice.post(
        "/api/services",
        json={"home_id": home["id"], "appliance_id": asset["id"], "category": "plumbing", "title": "Leak", "service_date": "2026-11-01"},
    ).json()["service"]
    rem = alice.post("/api/reminders", json={"category": "plumbing", "title": "Check", "due_date": "2027-01-01"}).json()

    assert bob.get("/api/homes").json() == []
    assert bob.get("/api/assets").json() == []
    assert bob.get("/api/services").json() == []
    assert bob.get("/api/reminders").json() == []
    assert bob.get(f"/api/services/{svc['id']}").status_code == 404
    assert bob.put(f"/api/homes/{home['id']}", json={"name": "Mine now"}).status_code == 404
    assert bob.put(f"/api/assets/{asset['id']}", json={"name": "Stolen AC", "appliance_type": "ac_service"}).status_code == 404
    assert bob.delete(f"/api/services/{svc['id']}").status_code == 404
    assert bob.post(f"/api/reminders/{rem['id']}/complete").status_code == 404
    assert bob.post("/api/services", json={"home_id": home["id"], "category": "plumbing", "title": "x", "service_date": "2026-11-01"}).status_code == 404
    assert bob.post("/api/assets", json={"home_id": home["id"], "category": "ac_service", "name": "AC"}).status_code == 404
    assert len(alice.get("/api/services").json()) == 1


# ----------------------------------------------------------------- CRUD & relationships
def test_appliance_and_service_crud_and_cascade(alice):
    home = alice.post("/api/homes", json={"name": "Main Home", "home_type": "villa"}).json()
    asset = alice.post(
        "/api/assets",
        json={"home_id": home["id"], "appliance_type": "geyser", "name": "Master Bath Geyser", "brand": "AO Smith"},
    ).json()
    assert asset["appliance_type"] == "geyser"

    # Edit appliance
    updated = alice.put(
        f"/api/assets/{asset['id']}",
        json={"home_id": home["id"], "appliance_type": "geyser", "name": "Master Geyser", "brand": "AO Smith", "model": "25L"},
    )
    assert updated.status_code == 200 and updated.json()["model"] == "25L"

    # Create service with approximate_date_text and ai_assisted source_type
    svc_res = alice.post(
        "/api/services",
        json={
            "home_id": home["id"],
            "appliance_id": asset["id"],
            "category": "geyser",
            "title": "Descaling",
            "approximate_date_text": "Last winter",
            "work_completed": "Element descaled",
            "warranty_information": "30 days service warranty",
            "source_type": "ai_assisted",
        },
    )
    assert svc_res.status_code == 201
    svc = svc_res.json()["service"]
    assert svc["service_date"] is None
    assert svc["approximate_date_text"] == "Last winter"
    assert svc["source_type"] == "ai_assisted"

    # Edit service
    edited = alice.put(
        f"/api/services/{svc['id']}",
        json={
            "home_id": home["id"],
            "appliance_id": asset["id"],
            "category": "geyser",
            "title": "Descaling & thermostat check",
            "approximate_date_text": "Nov 2025",
            "source_type": "manual",
        },
    )
    assert edited.status_code == 200 and edited.json()["title"] == "Descaling & thermostat check"

    # Deleting home cascades appliances & services
    assert alice.delete(f"/api/homes/{home['id']}").status_code == 204
    assert alice.get("/api/assets").json() == []
    assert alice.get("/api/services").json() == []


# ----------------------------------------------------------------- validation
def test_validation(alice):
    assert alice.post("/api/services", json={"category": "nope", "title": "x", "service_date": "2026-01-01"}).status_code == 422
    assert alice.post("/api/services", json={"category": "plumbing", "title": "x", "service_date": "2026-01-01", "rating": 9}).status_code == 422
    assert alice.post("/api/services", json={"category": "plumbing", "title": "x"}).status_code == 422  # neither date nor approx text
    assert alice.post("/api/reminders", json={"category": "plumbing", "title": "x", "due_date": "2026-01-01", "recurrence": "daily"}).status_code == 422


# ----------------------------------------------------------------- services & reminders
def test_service_with_followup_reminder_and_recurrence(alice):
    d = date.today() - timedelta(days=10)
    res = alice.post(
        "/api/services",
        json={"category": "ac_service", "title": "AC jet service", "service_date": d.isoformat(),
              "provider_type": "urban_company", "cost": "599", "create_reminder": True},
    )
    assert res.status_code == 201
    reminder = res.json()["reminder"]
    assert reminder["status"] == "upcoming"
    assert reminder["due_date"] == add_months(d, 6).isoformat()
    assert reminder["recurrence"] == "half_yearly"

    done = alice.post(f"/api/reminders/{reminder['id']}/complete").json()
    assert done["completed"]["status"] == "completed"
    assert done["next"]["due_date"] == add_months(add_months(d, 6), 6).isoformat()
    assert alice.post(f"/api/reminders/{reminder['id']}/complete").status_code == 409

    snoozed = alice.post(f"/api/reminders/{done['next']['id']}/snooze", json={"days": 7}).json()
    assert snoozed["status"] == "postponed"
    assert snoozed["due_date"] == (add_months(add_months(d, 6), 6) + timedelta(days=7)).isoformat()


def test_service_filters(alice):
    alice.post("/api/services", json={"category": "pest_control", "title": "Cockroach treatment", "service_date": "2025-05-01"})
    alice.post("/api/services", json={"category": "plumbing", "title": "Tap fix", "service_date": "2026-05-01"})
    assert len(alice.get("/api/services", params={"category": "plumbing"}).json()) == 1
    assert len(alice.get("/api/services", params={"year": 2025}).json()) == 1
    assert len(alice.get("/api/services", params={"q": "cockroach"}).json()) == 1


# ----------------------------------------------------------------- demo
def test_demo_data_is_labelled_and_removable(alice):
    assert alice.post("/api/demo").status_code == 201
    assert alice.post("/api/demo").status_code == 409
    services = alice.get("/api/services").json()
    assert services and all(s["is_demo"] and s["title"].startswith("[Demo]") for s in services)
    dash = alice.get("/api/dashboard").json()
    assert dash["has_demo_data"] is True and dash["counts"]["services"] == 6
    assert alice.delete("/api/demo").status_code == 204
    assert alice.get("/api/services").json() == []
    assert alice.get("/api/homes").json() == []


# ----------------------------------------------------------------- suggestions
def test_planner_insufficient_info_and_suggestion_accept_dismiss(alice, bob):
    # Insufficient information: empty account gets no artificial suggestions
    empty_res = alice.post("/api/suggestions/generate").json()
    assert empty_res["suggestions"] == []

    alice.post("/api/demo")
    res = alice.post("/api/suggestions/generate").json()
    assert res["source"] == "rules"
    assert len(res["suggestions"]) <= 5
    cats = {s["category"] for s in res["suggestions"]}
    assert "pest_control" in cats
    assert "ac_service" not in cats

    pest_sug = next(s for s in res["suggestions"] if s["category"] == "pest_control")
    assert pest_sug["evidence_basis"] == "user_records"
    assert bob.post(f"/api/suggestions/{pest_sug['id']}/accept", json={}).status_code == 404

    custom_due = (date.today() + timedelta(days=20)).isoformat()
    rem = alice.post(
        f"/api/suggestions/{pest_sug['id']}/accept",
        json={"title": "Kitchen pest check", "description": "Use odourless gel", "due_date": custom_due},
    ).json()
    assert rem["title"] == "Kitchen pest check"
    assert rem["description"] == "Use odourless gel"
    assert rem["due_date"] == custom_due
    assert rem["source"] == "suggestion" and rem["suggestion_id"] == pest_sug["id"]
    assert alice.post(f"/api/suggestions/{pest_sug['id']}/accept", json={}).status_code == 409

    # Dismissing another suggestion prevents accepting it later
    other = next((s for s in res["suggestions"] if s["id"] != pest_sug["id"]), None)
    if other:
        dismissed = alice.post(f"/api/suggestions/{other['id']}/dismiss").json()
        assert dismissed["status"] == "dismissed"
        assert alice.post(f"/api/suggestions/{other['id']}/accept", json={}).status_code == 409


def test_reminder_status_transitions(alice):
    due = (date.today() + timedelta(days=5)).isoformat()
    r = alice.post("/api/reminders", json={"category": "ac_service", "title": "AC check", "due_date": due}).json()
    assert r["status"] == "upcoming"

    postponed = alice.post(f"/api/reminders/{r['id']}/snooze", json={"days": 10}).json()
    assert postponed["status"] == "postponed"

    completed = alice.post(f"/api/reminders/{r['id']}/complete").json()["completed"]
    assert completed["status"] == "completed"
    assert alice.post(f"/api/reminders/{r['id']}/complete").status_code == 409

    reopened = alice.post(f"/api/reminders/{r['id']}/reopen").json()
    assert reopened["status"] == "upcoming"

    dismissed = alice.post(f"/api/reminders/{r['id']}/dismiss").json()
    assert dismissed["status"] == "dismissed"
    assert alice.post(f"/api/reminders/{r['id']}/dismiss").status_code == 409


# ----------------------------------------------------------------- AI suggestions (mocked)
def test_ai_suggestions_are_validated(alice, monkeypatch):
    home = alice.post("/api/homes", json={"name": "Flat"}).json()
    settings = get_settings()
    monkeypatch.setattr(settings, "openai_api_key", "sk-test")

    def fake_call(db, user, feature, prompt, name, schema, max_tokens=1400):
        assert "service_history" in prompt
        return {"suggestions": [
            {"category": "electrical", "title": "Electrical safety check", "reason": "Yearly check.",
             "suggested_date": "2000-01-01", "priority": "medium", "home_id": home["id"], "evidence_basis": "user_records"},
            {"category": "teleportation", "title": "bad", "reason": "x", "suggested_date": "2027-01-01", "priority": "low", "home_id": None, "evidence_basis": "general_guidance"},
            {"category": "plumbing", "title": "foreign home", "reason": "x", "suggested_date": "2027-01-01",
             "priority": "urgent", "home_id": "00000000-0000-0000-0000-000000000000", "evidence_basis": "general_guidance"},
        ]}

    monkeypatch.setattr(ai_client, "call_json", fake_call)
    res = alice.post("/api/suggestions/generate").json()
    assert res["source"] == "ai"
    assert len(res["suggestions"]) == 2
    first, second = res["suggestions"]
    assert first["suggested_date"] == date.today().isoformat()
    assert first["home_id"] == home["id"] and first["evidence_basis"] == "user_records"
    assert second["home_id"] is None and second["priority"] == "medium"


def test_ai_failure_falls_back_to_rules(alice, monkeypatch):
    monkeypatch.setattr(get_settings(), "openai_api_key", "sk-test")

    def boom(*a, **k):
        raise ai_client.AIUnavailable("down")

    monkeypatch.setattr(ai_client, "call_json", boom)
    res = alice.post("/api/suggestions/generate").json()
    assert res["source"] == "rules" and res["notice"]


# ----------------------------------------------------------------- service briefs
def test_prep_brief_rules_with_history_and_opt_out(alice, bob):
    alice.post("/api/demo")
    r = alice.post("/api/prep-briefs", json={"problem_description": "My AC is not cooling and drips water"})
    assert r.status_code == 201
    brief = r.json()
    assert brief["category"] == "ac_service"
    assert brief["urgency"] == "soon"
    assert brief["questions_to_ask"] and brief["information_to_confirm"]
    assert brief["previous_work"] and "AC jet service" in brief["previous_work"]
    assert bob.get(f"/api/prep-briefs/{brief['id']}").status_code == 404

    no_hist = alice.post(
        "/api/prep-briefs",
        json={"problem_description": "My AC is not cooling", "include_history": False},
    ).json()
    assert no_hist["previous_work"] is None

    urgent = alice.post("/api/prep-briefs", json={"problem_description": "Sparks from the kitchen socket"}).json()
    assert urgent["urgency"] == "urgent" and urgent["content"]["safety_notes"]

    # Generate draft -> edit -> save -> update
    draft = alice.post("/api/prep-briefs/generate", json={"problem_description": "Geyser not heating"}).json()
    assert alice.get("/api/prep-briefs").json()  # draft itself did not add another row
    saved = alice.post("/api/prep-briefs/save", json={**draft, "title": "Edited Geyser Brief"}).json()
    assert saved["title"] == "Edited Geyser Brief"
    updated = alice.put(
        f"/api/prep-briefs/{saved['id']}",
        json={"title": "Final Geyser Brief", "summary": "Updated summary", "questions_to_ask": ["Q1"], "information_to_confirm": ["C1"]},
    ).json()
    assert updated["title"] == "Final Geyser Brief" and updated["questions_to_ask"] == ["Q1"]


def test_pagination_and_suggestion_delete(alice):
    for i in range(3):
        alice.post("/api/services", json={"category": "plumbing", "title": f"Fix {i}", "service_date": f"2026-01-0{i+1}"})
    page1 = alice.get("/api/services", params={"limit": 2, "offset": 0}).json()
    page2 = alice.get("/api/services", params={"limit": 2, "offset": 2}).json()
    assert len(page1) == 2 and len(page2) == 1

    sugs = alice.post("/api/suggestions/generate").json()["suggestions"]
    if sugs:
        assert alice.delete(f"/api/suggestions/{sugs[0]['id']}").status_code == 204


def test_parse_requires_ai(alice):
    assert alice.post("/api/assistant/parse-service", json={"text": "AC serviced yesterday for 599"}).status_code == 503


def test_ai_rate_limit(alice, monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "openai_api_key", "sk-test")
    monkeypatch.setattr(s, "ai_daily_request_limit", 0)
    assert alice.post("/api/assistant/parse-service", json={"text": "AC serviced yesterday"}).status_code == 429


# ----------------------------------------------------------------- account
def test_export_and_delete(alice):
    alice.post("/api/demo")
    export = alice.get("/api/me/export").json()
    assert len(export["services"]) == 6 and export["profile"]["email"] == "alice@example.com"
    assert alice.delete("/api/me/data").status_code == 204
    assert alice.get("/api/me/export").json()["services"] == []


def test_email_nudges_and_test_email(alice, monkeypatch):
    # Toggle opt-in preference
    prof = alice.patch("/api/me", json={"email_nudges_enabled": True}).json()
    assert prof["email_nudges_enabled"] is True

    # Without RESEND_API_KEY, test-email returns 503
    assert alice.post("/api/me/test-email").status_code == 503

    # With RESEND_API_KEY and mocked httpx.post, test-email succeeds
    import httpx
    from types import SimpleNamespace

    sent = []

    def fake_post(url, **kwargs):
        sent.append((url, kwargs["json"]))
        return SimpleNamespace(status_code=200)

    monkeypatch.setattr(get_settings(), "resend_api_key", "re_test_123")
    monkeypatch.setattr(httpx, "post", fake_post)
    res = alice.post("/api/me/test-email")
    assert res.status_code == 200 and res.json()["status"] == "sent"
    assert sent and sent[0][1]["to"] == ["alice@example.com"]
