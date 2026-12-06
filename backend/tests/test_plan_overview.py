from tests.conftest import make_plan

MILESTONES = [
    {"title": "Pain control", "start_week": 1, "end_week": 2},
    {"title": "Strength", "start_week": 3, "end_week": 6},
]


def get_plan(client, plan_id):
    return next(p for p in client.get("/treatment_plans").get_json()["treatment_plans"] if p["plan_id"] == plan_id)


def test_plan_stores_goal_body_area_milestones_and_tasks(client, people):
    body = make_plan(
        client,
        people,
        goal="Run 5 km without pain",
        body_area="knee",
        milestones=MILESTONES,
        tasks=[{"text": "Ice after the session"}, {"text": "Walk 20 minutes", "done": True}],
    ).get_json()
    assert body["goal"] == "Run 5 km without pain"
    assert body["body_area"] == "knee"
    assert [m["title"] for m in body["milestones"]] == ["Pain control", "Strength"]
    assert [(t["text"], t["done"]) for t in body["tasks"]] == [
        ("Ice after the session", False),
        ("Walk 20 minutes", True),
    ]


def test_plan_update_replaces_lists_only_when_sent(client, people):
    plan_id = make_plan(client, people, milestones=MILESTONES).get_json()["plan_id"]

    assert client.put(f"/treatment_plans/{plan_id}", json={"phase": "Strength"}).status_code == 200
    assert len(get_plan(client, plan_id)["milestones"]) == 2

    client.put(f"/treatment_plans/{plan_id}", json={"milestones": [MILESTONES[1]], "tasks": [{"text": "Stretch"}]})
    plan = get_plan(client, plan_id)
    assert [m["title"] for m in plan["milestones"]] == ["Strength"]
    assert [t["text"] for t in plan["tasks"]] == ["Stretch"]


def test_plan_validation(client, people):
    assert make_plan(client, people, body_area="tail").status_code == 400
    bad_weeks = [{"title": "X", "start_week": 4, "end_week": 2}]
    assert make_plan(client, people, milestones=bad_weeks).status_code == 400
    plan_id = make_plan(client, people).get_json()["plan_id"]
    # Nested items must be complete even in a partial update.
    assert client.put(f"/treatment_plans/{plan_id}", json={"milestones": [{"title": "X"}]}).status_code == 400
    assert client.put(f"/treatment_plans/{plan_id}", json={"end_date": "2000-01-01"}).status_code == 400


def test_toggle_task(client, people):
    plan = make_plan(client, people, tasks=[{"text": "Stretch"}]).get_json()
    task_id = plan["tasks"][0]["task_id"]
    assert client.put(f"/plan_task/{task_id}", json={"done": True}).get_json()["done"] is True
    assert get_plan(client, plan["plan_id"])["tasks"][0]["done"] is True
    assert client.put(f"/plan_task/{task_id}", json={"done": "yes"}).status_code == 400
    assert client.put("/plan_task/999", json={"done": True}).status_code == 404


def test_deleting_patient_removes_milestones_and_tasks(client, people):
    make_plan(client, people, milestones=MILESTONES, tasks=[{"text": "Stretch"}])
    assert client.delete(f"/patient/{people['patient_id']}").status_code == 200
    from app.extensions import db
    from app.models import PlanMilestone, PlanTask

    assert db.session.scalar(db.select(db.func.count()).select_from(PlanMilestone)) == 0
    assert db.session.scalar(db.select(db.func.count()).select_from(PlanTask)) == 0
