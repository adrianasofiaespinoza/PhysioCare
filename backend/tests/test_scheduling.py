from datetime import date

import pytest

from app.scheduling import Rule, parse_frequency, plan_dates
from tests.conftest import make_appointment, make_plan

WEDNESDAY = date(2026, 5, 20)


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("2 times/week", Rule(weekdays=(0, 3))),
        ("3 times per week", Rule(weekdays=(0, 2, 4))),
        ("3x/week", Rule(weekdays=(0, 2, 4))),
        ("2 veces por semana", Rule(weekdays=(0, 3))),
        ("1 time/week", Rule(weekdays=(2,))),
        ("Weekly", Rule(weekdays=(2,))),
        ("semanal", Rule(weekdays=(2,))),
        ("Biweekly", Rule(interval_days=14)),
        ("quincenal", Rule(interval_days=14)),
        ("daily", Rule(weekdays=(0, 1, 2, 3, 4))),
        ("Diario", Rule(weekdays=(0, 1, 2, 3, 4))),
        ("whenever possible", None),
        ("9 times/week", None),
        ("", None),
    ],
)
def test_parse_frequency(text, expected):
    assert parse_frequency(text, WEDNESDAY) == expected


def test_plan_dates_for_fixed_weekdays_and_intervals():
    dates = plan_dates(Rule(weekdays=(0, 3)), date(2026, 5, 20), date(2026, 6, 1))
    assert dates == [date(2026, 5, 21), date(2026, 5, 25), date(2026, 5, 28), date(2026, 6, 1)]
    biweekly = plan_dates(Rule(interval_days=14), date(2026, 5, 20), date(2026, 6, 20))
    assert biweekly == [date(2026, 5, 20), date(2026, 6, 3), date(2026, 6, 17)]
    assert plan_dates(Rule(weekdays=(0,)), date(2026, 6, 1), date(2026, 5, 1)) == []


def test_creating_a_plan_generates_its_appointments(client, people):
    response = make_plan(client, people)
    assert response.status_code == 201
    body = response.get_json()
    assert body["appointments_generated"] == {
        "status": "success",
        "message": "Successfully generated 9 appointments",
        "count": 9,
        "failed": 0,
        "total_dates": 9,
    }
    appointments = client.get(f"/appointments/plan/{body['plan_id']}").get_json()["appointments"]
    assert len(appointments) == 9
    assert {a["app_time"] for a in appointments} == {"09:00:00"}
    assert {date.fromisoformat(a["app_date"]).weekday() for a in appointments} == {0, 3}
    assert all(a["app_status"] == "scheduled" and a["plan_id"] == body["plan_id"] for a in appointments)


def test_generated_appointments_avoid_the_therapists_busy_hours(client, people):
    make_appointment(client, people, app_date="2026-05-21", app_time="09:00:00")
    plan = make_plan(client, people, end_date="2026-05-21").get_json()
    generated = client.get(f"/appointments/plan/{plan['plan_id']}").get_json()["appointments"]
    assert [(a["app_date"], a["app_time"]) for a in generated] == [("2026-05-21", "10:00:00")]


def test_unknown_frequency_creates_the_plan_without_appointments(client, people):
    body = make_plan(client, people, frequency="as needed").get_json()
    assert body["appointments_generated"]["status"] == "skipped"
    assert client.get("/appointments").get_json() == {"appointments": []}


def test_plan_with_end_before_start_is_rejected(client, people):
    response = make_plan(client, people, start_date="2026-06-20", end_date="2026-05-20")
    assert response.status_code == 400


def test_deleting_a_plan_keeps_its_appointments_as_independent(client, people):
    plan = make_plan(client, people).get_json()
    assert client.delete(f"/treatment_plans/{plan['plan_id']}").status_code == 200
    appointments = client.get("/appointments").get_json()["appointments"]
    assert len(appointments) == 9
    assert {a["plan_id"] for a in appointments} == {None}
