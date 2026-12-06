from tests.conftest import PATIENT, THERAPIST, make_appointment


def test_create_and_list_patients(client):
    response = client.post("/patient", json=PATIENT)
    assert response.status_code == 201
    created = response.get_json()
    assert created["patient_id"] == 1
    assert created["birth_date"] == "1985-03-12"
    assert client.get("/patients").get_json() == {"patients": [created]}


def test_create_rejects_missing_fields(client):
    response = client.post("/patient", json={"first_name": "Only"})
    assert response.status_code == 400
    assert "last_name" in response.get_json()["error"]


def test_partial_update_parses_dates(client):
    client.post("/physiotherapist", json=THERAPIST)
    response = client.put("/physiotherapist/1", json={"hire_date": "2025-02-01", "active": False})
    assert response.get_json() == {"message": "Physiotherapist updated successfully"}
    therapist = client.get("/physiotherapists").get_json()["physiotherapists"][0]
    assert therapist["hire_date"] == "2025-02-01"
    assert therapist["active"] is False
    assert therapist["first_name"] == "Laura"


def test_update_and_delete_missing_records_return_404(client):
    assert client.put("/patient/99", json={"first_name": "X"}).status_code == 404
    assert client.delete("/patient/99").status_code == 404
    assert client.delete("/billing/99").get_json() == {"error": "Billing not found"}


def test_appointment_session_and_billing_flow(client, people):
    appointment = make_appointment(client, people).get_json()
    session = client.post(
        "/therapy_session",
        json={
            "appointment_id": appointment["appointment_id"],
            "session_date": "2026-05-21",
            "techniques": "Manual therapy",
            "pain_level": 4,
            "progress_notes": "Improving",
        },
    )
    billing = client.post(
        "/billing",
        json={
            "appointment_id": appointment["appointment_id"],
            "amount": "50.00",
            "payment_date": "2026-05-21",
            "method": "Card",
            "payment_status": "Paid",
            "notes": "Paid in full",
        },
    )
    assert session.status_code == 201
    assert billing.status_code == 201
    assert billing.get_json()["amount"] == "50.00"

    history = client.get(f"/medical_history/patient/{people['patient_id']}").get_json()["medical_history"]
    assert history[0]["doctor"] == "Dr. Laura Medina"
    assert history[0]["treatment"] == "Manual therapy"
    assert len(client.get(f"/billings/patient/{people['patient_id']}").get_json()["billings"]) == 1


def test_deleting_an_appointment_deletes_its_session_and_billing(client, people):
    appointment = make_appointment(client, people).get_json()
    client.post(
        "/billing",
        json={
            "appointment_id": appointment["appointment_id"],
            "amount": "20.00",
            "payment_date": "2026-05-21",
            "method": "Cash",
            "payment_status": "Paid",
            "notes": "-",
        },
    )
    response = client.delete(f"/appointment/{appointment['appointment_id']}")
    assert response.get_json() == {"message": f"Appointment {appointment['appointment_id']} deleted successfully"}
    assert client.get("/billings").get_json() == {"billings": []}


def test_deleting_a_patient_deletes_their_appointments(client, people):
    make_appointment(client, people)
    assert client.delete(f"/patient/{people['patient_id']}").status_code == 200
    assert client.get("/appointments").get_json() == {"appointments": []}
    assert len(client.get("/physiotherapists").get_json()["physiotherapists"]) == 1


def test_report_counts_appointments_by_therapist(client, people):
    make_appointment(client, people)
    make_appointment(client, people, app_time="11:00:00")
    report = client.get("/reports/appointments_by_therapist").get_json()["appointments_by_therapist"]
    assert report == [{"therapist_id": 1, "first_name": "Laura", "last_name": "Medina", "total_appointments": 2}]


def test_billing_has_invoice_number_concept_and_due_date(client, people):
    appointment = make_appointment(client, people).get_json()
    billing = client.post(
        "/billing",
        json={
            "appointment_id": appointment["appointment_id"],
            "amount": "35.00",
            "payment_date": "2026-05-21",
            "due_date": "2026-06-05",
            "concept": "Knee rehabilitation session",
            "method": "Insurance",
            "payment_status": "In process",
            "notes": "-",
        },
    ).get_json()
    assert billing["invoice_number"] == "INV-000001"
    assert billing["due_date"] == "2026-06-05"
    assert billing["concept"] == "Knee rehabilitation session"


def test_physiotherapist_gender_is_optional_and_validated(client):
    created = client.post("/physiotherapist", json={**THERAPIST, "gender": "F"}).get_json()
    assert created["gender"] == "F"
    assert client.post("/physiotherapist", json=THERAPIST).get_json()["gender"] is None
    assert client.post("/physiotherapist", json={**THERAPIST, "gender": "X"}).status_code == 400
    # A partial update without gender keeps it.
    therapist_id = created["therapist_id"]
    client.put(f"/physiotherapist/{therapist_id}", json={"active": False})
    therapists = client.get("/physiotherapists").get_json()["physiotherapists"]
    assert next(t for t in therapists if t["therapist_id"] == therapist_id)["gender"] == "F"
