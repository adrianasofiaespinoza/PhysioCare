from tests.conftest import make_plan


def test_plan_reports_progress_and_next_appointment(client, people):
    plan = make_plan(client, people, start_date="2026-06-01", end_date="2026-06-14", phase="Mobility").get_json()
    assert plan["phase"] == "Mobility"
    assert plan["total_sessions"] == 4
    assert plan["completed_sessions"] == 0
    assert plan["next_appointment"] == {"date": "2026-06-01", "time": "09:00:00"}

    appointments = client.get(f"/appointments/plan/{plan['plan_id']}").get_json()["appointments"]
    client.put(f"/appointment/{appointments[0]['appointment_id']}", json={"app_status": "completed"})
    client.put(f"/appointment/{appointments[1]['appointment_id']}", json={"app_status": "cancelled"})

    listed = client.get("/treatment_plans").get_json()["treatment_plans"][0]
    assert listed["completed_sessions"] == 1
    assert listed["total_sessions"] == 3
    assert listed["next_appointment"]["date"] == appointments[2]["app_date"]


def test_plan_status_must_be_known(client, people):
    assert make_plan(client, people, plan_status="Paused").status_code == 201
    assert make_plan(client, people, plan_status="Whatever").status_code == 400


def test_exercise_templates(client):
    created = client.post(
        "/exercise_template",
        json={
            "name": "Knee strengthening",
            "exercises": [
                {"name": "Quadriceps sets", "sets": 3, "reps": "12 reps"},
                {"name": "Single-leg balance", "sets": 3, "reps": "30 s"},
            ],
        },
    )
    assert created.status_code == 201
    template = created.get_json()
    assert [e["name"] for e in template["exercises"]] == ["Quadriceps sets", "Single-leg balance"]

    client.put("/exercise_template/1", json={"exercises": [{"name": "Glute bridge", "sets": 3, "reps": "15 reps"}]})
    listed = client.get("/exercise_templates").get_json()["exercise_templates"][0]
    assert listed["name"] == "Knee strengthening"
    assert [e["name"] for e in listed["exercises"]] == ["Glute bridge"]

    assert (
        client.post(
            "/exercise_template", json={"name": "X", "exercises": [{"name": "Y", "sets": 0, "reps": "1"}]}
        ).status_code
        == 400
    )
    assert client.delete("/exercise_template/1").status_code == 200
    assert client.get("/exercise_templates").get_json() == {"exercise_templates": []}
