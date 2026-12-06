from app.extensions import db
from app.models import SessionExercise, SessionMeasurement
from tests.conftest import make_appointment

SESSION = {
    "session_date": "2026-05-21",
    "techniques": "Strengthening and neuromuscular control",
    "pain_before": 6,
    "pain_level": 3,
    "duration_min": 45,
    "progress_notes": "Good tolerance to exercise",
    "measurements": [{"movement": "Knee flexion", "degrees": 115}],
    "exercises": [
        {"name": "Quadriceps sets", "sets": 3, "reps": "12 reps"},
        {"name": "Single-leg balance", "sets": 3, "reps": "30 s", "done": False},
    ],
}


def test_session_with_measurements_and_exercises(client, people):
    appointment = make_appointment(client, people).get_json()
    created = client.post("/therapy_session", json={**SESSION, "appointment_id": appointment["appointment_id"]})
    assert created.status_code == 201
    session = created.get_json()
    assert session["pain_before"] == 6
    assert session["measurements"] == [{"measurement_id": 1, "movement": "Knee flexion", "degrees": 115}]
    assert [e["done"] for e in session["exercises"]] == [True, False]

    client.put("/therapy_session/1", json={"measurements": [{"movement": "Knee flexion", "degrees": 120}]})
    updated = client.get("/therapy_sessions").get_json()["therapy_sessions"][0]
    assert updated["measurements"][0]["degrees"] == 120
    assert len(updated["exercises"]) == 2


def test_session_without_new_fields_still_works(client, people):
    appointment = make_appointment(client, people).get_json()
    payload = {k: SESSION[k] for k in ("session_date", "techniques", "pain_level", "progress_notes")}
    created = client.post("/therapy_session", json={**payload, "appointment_id": appointment["appointment_id"]})
    assert created.status_code == 201
    assert created.get_json()["measurements"] == []


def test_pain_scale_is_validated(client, people):
    appointment = make_appointment(client, people).get_json()
    payload = {**SESSION, "appointment_id": appointment["appointment_id"], "pain_before": 11}
    assert client.post("/therapy_session", json=payload).status_code == 400


def test_deleting_the_appointment_deletes_session_details(app, client, people):
    appointment = make_appointment(client, people).get_json()
    client.post("/therapy_session", json={**SESSION, "appointment_id": appointment["appointment_id"]})
    assert client.delete(f"/appointment/{appointment['appointment_id']}").status_code == 200
    assert db.session.scalars(db.select(SessionMeasurement)).all() == []
    assert db.session.scalars(db.select(SessionExercise)).all() == []
