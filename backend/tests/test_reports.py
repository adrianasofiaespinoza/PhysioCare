from tests.conftest import PATIENT, make_appointment, make_plan


def bill(client, appointment_id, amount, day, status="Paid"):
    client.post(
        "/billing",
        json={
            "appointment_id": appointment_id,
            "amount": amount,
            "payment_date": day,
            "method": "Card",
            "payment_status": status,
            "notes": "-",
        },
    )


def test_summary_for_a_period(client, people):
    client.put(f"/patient/{people['patient_id']}", json={"registered_on": "2026-04-10"})
    client.post("/patient", json={**PATIENT, "first_name": "Ana", "registered_on": "2026-05-03"})

    done = make_appointment(client, people, app_date="2026-05-04", app_status="completed").get_json()
    make_appointment(client, people, app_date="2026-05-05", app_status="completed")
    make_appointment(client, people, app_date="2026-05-06", app_status="no-show")
    make_appointment(client, people, app_date="2026-05-07", app_status="cancelled")
    old = make_appointment(client, people, app_date="2026-04-20", app_status="completed").get_json()
    bill(client, done["appointment_id"], "35.00", "2026-05-04")
    bill(client, done["appointment_id"], "10.00", "2026-05-04", status="Pending")
    bill(client, old["appointment_id"], "20.00", "2026-04-20")

    report = client.get("/reports/summary?start=2026-05-01&end=2026-05-31").get_json()
    assert report["current"] == {
        "patients": 2,
        "new_patients": 1,
        "appointments": 4,
        "attended": 2,
        "missed": 1,
        "attendance_rate": 0.667,
        "revenue": "35.00",
    }
    assert report["previous"]["revenue"] == "20.00"
    assert report["previous"]["patients"] == 1
    assert [m["month"] for m in report["months"]] == ["2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05"]
    assert report["months"][-1]["attended"] == 2
    assert report["by_therapist"] == [{"therapist_id": 1, "name": "Laura Medina", "attended": 2}]


def test_summary_counts_discharges(client, people):
    make_plan(client, people, plan_status="Completed", frequency="unknown")
    make_plan(client, people, plan_status="Active", frequency="unknown")
    make_plan(client, people, plan_status="Cancelled", frequency="unknown")
    plans = client.get("/reports/summary").get_json()["plans"]
    assert plans == {"completed": 1, "ongoing": 1, "discharge_rate": 0.5}


def test_summary_rejects_bad_dates(client):
    assert client.get("/reports/summary?start=2026-05-31&end=2026-05-01").status_code == 400
    assert client.get("/reports/summary?start=yesterday").status_code == 400


def test_new_patients_get_a_registration_date(client):
    created = client.post("/patient", json=PATIENT).get_json()
    assert created["registered_on"]
