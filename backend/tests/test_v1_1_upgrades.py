"""Tests for v1.1 upgrades: evacuation routing, draft alert isolation, district-scoped metrics, DFSI provenance."""
from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient

from app.core.rate_limit import LoginThrottle
from app.intelligence.flood_ml_v2 import flood_model_v2
from app.response.routing import FloodZone, find_evacuation_route


def _auth(client: TestClient, email: str, pwd: str) -> dict:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": pwd})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_evacuation_routing_avoids_flooded_shelter():
    facs = [
        {"name": "Flooded Shelter", "category": "shelter", "latitude": 19.03, "longitude": 72.83, "capacity": 500},
        {"name": "Safe Shelter", "category": "shelter", "latitude": 19.05, "longitude": 72.85, "capacity": 400},
    ]
    zones = [FloodZone(19.03, 72.83, 500, closed=True)]
    res = find_evacuation_route((19.01, 72.81), facs, zones, category="shelter")
    assert res["found"] is True
    assert res["target_facility"]["name"] == "Safe Shelter"
    assert res["flooded_segments_on_route"] == 0


def test_evacuation_api_respects_jurisdiction(client: TestClient):
    h = _auth(client, "officer_mumbai@disastermgmt.gov", "Officer@123456")
    # District 4 is Pune -> Mumbai officer must be rejected
    denied = client.post(
        "/api/v1/response/evacuate",
        headers=h,
        json={"district_id": 4, "origin": {"lat": 18.52, "lon": 73.85}},
    )
    assert denied.status_code in (403, 404)


def test_draft_alert_not_exposed_to_public(client: TestClient):
    h_off = _auth(client, "officer_mumbai@disastermgmt.gov", "Officer@123456")
    h_cit = _auth(client, "citizen@example.com", "Citizen@123456")
    now = datetime.now(timezone.utc)
    draft_res = client.post(
        "/api/v1/alerts/draft",
        headers=h_off,
        json={
            "type": "flood",
            "title": "Internal Draft Flood Alert",
            "description": "Draft advisory for officer review",
            "severity": "high",
            "issuer": "Mumbai EOC",
            "valid_from": now.isoformat(),
            "valid_to": (now + timedelta(hours=6)).isoformat(),
            "district_ids": [2],
        },
    )
    assert draft_res.status_code == 201, draft_res.text
    alert_id = draft_res.json()["id"]

    # Unauthenticated and citizen callers must be denied draft alerts
    assert client.get(f"/api/v1/alerts/{alert_id}").status_code == 403
    assert client.get(f"/api/v1/alerts/{alert_id}", headers=h_cit).status_code == 403
    # Officer can read draft
    assert client.get(f"/api/v1/alerts/{alert_id}", headers=h_off).status_code == 200


def test_officer_metrics_scopes_active_alerts_to_district(client: TestClient):
    h_pune = _auth(client, "officer_pune@disastermgmt.gov", "Officer@123456")
    h_mumbai = _auth(client, "officer_mumbai@disastermgmt.gov", "Officer@123456")
    before_mumbai = client.get("/api/v1/officer/metrics", headers=h_mumbai).json()["metrics"]["active_alerts"]

    now = datetime.now(timezone.utc)
    r = client.post(
        "/api/v1/alerts",
        headers=h_pune,
        json={
            "type": "flood",
            "title": "Pune Scoped Alert",
            "description": "Only affects Pune",
            "severity": "medium",
            "issuer": "Pune EOC",
            "valid_from": now.isoformat(),
            "valid_to": (now + timedelta(hours=6)).isoformat(),
            "district_ids": [4],
        },
    )
    assert r.status_code == 201, r.text
    after_mumbai = client.get("/api/v1/officer/metrics", headers=h_mumbai).json()["metrics"]["active_alerts"]
    assert after_mumbai == before_mumbai


def test_flood_v2_district_dfsi_provenance():
    mapped = flood_model_v2.predict(district_id=2, observations={"rainfall": {"values": {"rainfall_1h_mm": 10}}})
    assert mapped["feature_provenance"]["dfsi_score"] == "district_profile_dfsi"
    assert mapped["contributing_factors"]["dfsi_score"] == 18.0

    unmapped = flood_model_v2.predict(district_id=999, observations={"rainfall": {"values": {"rainfall_1h_mm": 10}}})
    assert unmapped["feature_provenance"]["dfsi_score"].startswith("training_median")


def test_login_throttle_fallback_without_redis():
    t = LoginThrottle(use_redis=False)
    for _ in range(5):
        assert t.retry_after("1.2.3.4", "u@example.com") == 0
        t.record_failure("1.2.3.4", "u@example.com")
    assert t.retry_after("1.2.3.4", "u@example.com") > 0
    t.reset("1.2.3.4", "u@example.com")
    assert t.retry_after("1.2.3.4", "u@example.com") == 0


def test_overview_includes_composite_risk_summary(client: TestClient):
    res = client.get("/api/v1/overview?district_id=2")
    assert res.status_code == 200
    re = res.json()["risk_estimates"]
    assert "composite_risk_level" in re
    assert "calculated_score" in re
