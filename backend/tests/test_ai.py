"""Unit tests for the OpenAI intelligence layer using mocked OpenAI SDK responses."""

import json
from types import SimpleNamespace

import openai

from app.core.config import get_settings


def _mock_openai(monkeypatch, payload: dict):
    """Patches openai.OpenAI so ai_client.call_json exercises the real SDK wrapper."""
    calls = []

    class FakeCompletions:
        def create(self, **kwargs):
            calls.append(kwargs)
            return SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(payload)))],
                usage=SimpleNamespace(prompt_tokens=120, completion_tokens=80),
            )

    class FakeOpenAI:
        def __init__(self, **kwargs):
            self.kwargs = kwargs
            self.chat = SimpleNamespace(completions=FakeCompletions())

    monkeypatch.setattr(get_settings(), "openai_api_key", "sk-test-mock")
    monkeypatch.setattr(openai, "OpenAI", FakeOpenAI)
    return calls


def test_ai_feature_1_natural_language_extraction(alice, monkeypatch):
    calls = _mock_openai(
        monkeypatch,
        {
            "category": "ac_service",
            "title": "AC servicing",
            "service_date": None,
            "approximate_date_text": "April, year unknown",
            "work_completed": "Filter cleaning and cooling check",
            "provider_type": "other",
            "provider_name": None,
            "warranty_information": None,
            "cost": None,
            "notes": "Technician cleaned filters and checked cooling.",
            "missing_information": ["Exact date", "Parts replaced", "Warranty status"],
        },
    )

    res = alice.post(
        "/api/assistant/parse-service",
        json={"text": "Had my AC serviced around April. The technician cleaned the filters and checked cooling."},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["category"] == "ac_service"
    assert data["service_date"] is None  # never invents an exact date from "around April"
    assert data["approximate_date_text"] == "April, year unknown"
    assert data["work_completed"] == "Filter cleaning and cooling check"
    assert "Exact date" in data["missing_information"]
    assert calls[0]["response_format"]["type"] == "json_schema"
    assert calls[0]["response_format"]["json_schema"]["strict"] is True


def test_ai_feature_2_maintenance_planning_max_5_and_basis(alice, monkeypatch):
    suggestions = [
        {
            "category": "ac_service",
            "title": f"Suggestion {i}",
            "reason": "Based on your history.",
            "suggested_timing": "Next month",
            "suggested_date": "2027-02-01",
            "priority": "medium",
            "home_id": None,
            "evidence_basis": basis,
            "supporting_information": "Last service log",
            "confidence_label": "high",
            "recommended_next_step": "Set a reminder",
        }
        for i, basis in enumerate(
            [
                "user_records",
                "general_guidance",
                "requires_confirmation",
                "user_records",
                "general_guidance",
                "general_guidance",  # 6th should be capped to max 5
            ]
        )
    ]
    _mock_openai(monkeypatch, {"suggestions": suggestions})

    res = alice.post("/api/suggestions/generate")
    assert res.status_code == 200
    body = res.json()
    assert body["source"] == "ai"
    assert len(body["suggestions"]) == 5
    bases = {s["evidence_basis"] for s in body["suggestions"]}
    assert bases == {"user_records", "general_guidance", "requires_confirmation"}
    assert body["suggestions"][0]["supporting_information"] == "Last service log"
    assert body["suggestions"][0]["recommended_next_step"] == "Set a reminder"


def test_ai_feature_3_need_interpretation(alice, monkeypatch):
    _mock_openai(
        monkeypatch,
        {
            "likely_category": "water_purifier",
            "clarified_problem": "Water purifier flow has slowed down.",
            "missing_information": ["Purifier brand and model", "Date of last filter change"],
            "safety_considerations": [],
        },
    )

    res = alice.post(
        "/api/assistant/interpret-need",
        json={"requirement": "My RO water purifier flow is very slow lately"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "ai"
    assert data["likely_category"] == "water_purifier"
    assert "Purifier brand and model" in data["missing_information"]


def test_ai_feature_4_service_brief_generation(alice, monkeypatch):
    _mock_openai(
        monkeypatch,
        {
            "category": "electrical",
            "title": "Prepare for electrical inspection",
            "urgency": "urgent",
            "summary": "Brief for a qualified electrician to inspect tripping MCB.",
            "checklist": ["Keep the distribution board accessible"],
            "questions_to_ask": ["Will you test the RCCB and earthing?"],
            "info_to_share": ["MCB trips when the geyser is switched on"],
            "important_considerations": [
                "Use a qualified electrician for any wiring or MCB work.",
                "Confirm inspection charges before work begins.",
            ],
            "safety_notes": ["Switch off the affected circuit until inspected."],
            "diy_checks": [],
        },
    )

    res = alice.post(
        "/api/prep-briefs/generate",
        json={"problem_description": "The MCB keeps tripping when I turn on the geyser"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "ai"
    assert data["urgency"] == "urgent"
    assert len(data["content"]["important_considerations"]) == 2
    assert data["questions_to_ask"] == ["Will you test the RCCB and earthing?"]
