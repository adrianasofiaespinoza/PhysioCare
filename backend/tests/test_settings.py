from datetime import date

from tests.conftest import make_plan


def test_settings_have_defaults_and_partial_updates(client):
    settings = client.get("/settings").get_json()
    assert settings["clinic_name"] == "PhysioCare"
    assert (settings["opening_hour"], settings["closing_hour"], settings["working_days"]) == (9, 18, "0,1,2,3,4")

    updated = client.put("/settings", json={"city": "Quito", "currency": "USD"}).get_json()
    assert updated["city"] == "Quito"
    assert updated["clinic_name"] == "PhysioCare"


def test_settings_validation(client):
    assert client.put("/settings", json={"opening_hour": 18}).status_code == 400  # not before closing (18)
    assert client.put("/settings", json={"working_days": "0,7"}).status_code == 400
    assert client.put("/settings", json={"working_days": "1,1"}).status_code == 400
    assert client.put("/settings", json={"clinic_name": ""}).status_code == 400
    assert client.put("/settings", json={"user_name": ""}).status_code == 400


def test_settings_store_the_user_profile(client):
    assert client.get("/settings").get_json()["user_name"] == "Team"
    updated = client.put(
        "/settings", json={"user_name": "Ana Torres", "user_role": "Physiotherapist", "user_avatar": "abc"}
    ).get_json()
    assert (updated["user_name"], updated["user_role"], updated["user_avatar"]) == (
        "Ana Torres",
        "Physiotherapist",
        "abc",
    )


def test_scheduler_uses_the_opening_hours(client, people):
    client.put("/settings", json={"opening_hour": 14, "closing_hour": 16})
    body = make_plan(client, people, start_date="2026-06-01", end_date="2026-06-07").get_json()
    appointments = client.get(f"/appointments/plan/{body['plan_id']}").get_json()["appointments"]
    assert {a["app_time"] for a in appointments} == {"14:00:00"}


def test_scheduler_skips_days_when_the_clinic_is_closed(client, people):
    # Mon-Sat pattern, but the clinic opens Monday to Friday: the Saturday is reported as failed.
    body = make_plan(
        client, people, start_date="2026-06-01", end_date="2026-06-07", frequency="6 times/week"
    ).get_json()
    assert body["appointments_generated"]["count"] == 5
    assert body["appointments_generated"]["failed"] == 1
    appointments = client.get(f"/appointments/plan/{body['plan_id']}").get_json()["appointments"]
    assert all(date.fromisoformat(a["app_date"]).weekday() < 5 for a in appointments)
