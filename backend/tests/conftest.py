import pytest

from app import create_app
from app.extensions import db

THERAPIST = {
    "first_name": "Laura",
    "last_name": "Medina",
    "specialization": "Sports",
    "phone_number": "0990000000",
    "email": "laura@example.com",
    "hire_date": "2024-01-10",
    "license_no": "LIC-1",
    "active": True,
}

PATIENT = {
    "first_name": "Carlos",
    "last_name": "Vega",
    "birth_date": "1985-03-12",
    "gender": "M",
    "phone_number": "0980000000",
    "email": "carlos@example.com",
    "address": "Av. Amazonas",
}


@pytest.fixture
def app():
    app = create_app({"SQLALCHEMY_DATABASE_URI": "sqlite://", "TESTING": True})
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def people(client):
    """Create one therapist and one patient; return their ids."""
    therapist = client.post("/physiotherapist", json=THERAPIST).get_json()
    patient = client.post("/patient", json=PATIENT).get_json()
    return {"therapist_id": therapist["therapist_id"], "patient_id": patient["patient_id"]}


def make_plan(client, people, **overrides):
    payload = {
        **people,
        "diagnosis": "Lower back pain",
        "start_date": "2026-05-20",
        "end_date": "2026-06-20",
        "frequency": "2 times/week",
        "plan_status": "Active",
        **overrides,
    }
    return client.post("/treatment_plans", json=payload)


def make_appointment(client, people, **overrides):
    payload = {
        **people,
        "app_date": "2026-05-21",
        "app_time": "10:00:00",
        "app_status": "scheduled",
        "notes": "Initial evaluation",
        **overrides,
    }
    return client.post("/appointment", json=payload)
